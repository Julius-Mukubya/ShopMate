<?php

namespace App\Analytics;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Turns the figures into plain statements worth acting on. Every rule is a fixed, readable test with a minimum sample
 * (Settings): below it nothing is said. Each insight stores the figures it rests on, so it can be checked, not trusted.
 * Insights describe what the data shows; they never change a marketplace rule, ranking or price.
 */
final class InsightEngine
{
    /** @var list<array{type: string, label: string, rule: string}> */
    /**
     * What each kind of observation cannot tell you. Shown with every insight, so a pattern is never read as a cause.
     *
     * @var array<string, string>
     */
    public const LIMITS = [
        'sales_change' => 'Compares two periods of different length of activity; seasonal effects, promotions and one large order can move it. It does not say why sales changed.',
        'category_change' => 'Counts confirmed orders only. A category with few orders swings widely, and a rename or move of products can look like growth.',
        'views_no_orders' => 'Views are recorded only since tracking began, and a view does not show intent. Price, stock and photos are possible reasons, not findings.',
        'unmet_search' => 'Search terms are cleaned and grouped, so spelling variants may be split. A search with no result may have been answered by a differently worded listing.',
        'unmet_request' => 'Requests are posted by customers who may also have been served another way. Counts show asking, not the size of the market.',
        'supplier_cancellations' => 'Cancellations can be caused by the customer, payment or stock. The rule cannot tell which, and small samples are noisy.',
        'stockout_demand' => 'Stock levels are as last recorded; views do not mean the product would have sold.',
        'source_no_orders' => 'Attribution covers only orders placed after tracking began and uses the recorded source; visits blocked by privacy settings are absent.',
        'area_without_suppliers' => 'Delivery areas are typed by customers and supplier districts are registered ones, so names may not match exactly.',
    ];

    public const RULES = [
        ['type' => 'sales_change', 'label' => 'Sales change', 'rule' => 'Confirmed value moved by at least the growth threshold against the previous period, with enough orders in either period.'],
        ['type' => 'category_change', 'label' => 'Category change', 'rule' => 'A category\'s confirmed orders rose or fell by at least the growth threshold, with enough orders in either period.'],
        ['type' => 'views_no_orders', 'label' => 'Viewed but not bought', 'rule' => 'A product with at least the minimum number of views and no orders in the period.'],
        ['type' => 'unmet_search', 'label' => 'Searches without results', 'rule' => 'A search term that returned nothing and was repeated at least the unmet-demand minimum.'],
        ['type' => 'unmet_request', 'label' => 'Requests without offers', 'rule' => 'A category where at least the unmet-demand minimum of requests received no offer.'],
        ['type' => 'supplier_cancellations', 'label' => 'Frequent cancellations', 'rule' => 'A supplier with at least three orders in the period and 30% or more cancelled.'],
        ['type' => 'stockout_demand', 'label' => 'Out of stock but wanted', 'rule' => 'A product at zero stock that still had at least the minimum number of views.'],
        ['type' => 'source_no_orders', 'label' => 'Traffic that does not buy', 'rule' => 'A traffic source with at least the minimum number of sessions and no orders credited.'],
        ['type' => 'area_without_suppliers', 'label' => 'Demand without local suppliers', 'rule' => 'A district with several orders delivered to it and no approved supplier based in it.'],
    ];

    /**
     * Works out insights for the period and stores new ones; an insight already stored for the same period is updated,
     * and its acknowledged or dismissed state is kept.
     *
     * @return array{found: int, new: int}
     */
    public static function generate(Period $period): array
    {
        $min = Settings::int('insight_min_sample');
        $minOrders = max(3, intdiv($min, 5));
        $growth = Settings::int('growth_threshold');
        $unmet = Settings::int('unmet_demand_min');
        $filters = Filters::fromRequest(Request::create('/', 'GET'));
        $found = [];

        $push = function (array $row) use (&$found, $period): void {
            $row['period_from'] = $period->from->toDateString();
            $row['period_to'] = $period->to->toDateString();
            $row['compare_from'] = $period->hasCompare() ? $period->compareFrom->toDateString() : null;
            $row['compare_to'] = $period->hasCompare() ? $period->compareTo->toDateString() : null;
            $found[] = $row;
        };

        $category = Sql::orderCategory();

        // 1. Overall sales movement.
        if ($period->hasCompare()) {
            $now = OrderQuery::totals($period, $filters);
            $was = OrderQuery::totals($period, $filters, true);

            if (max($now['confirmed'], $was['confirmed']) >= $minOrders && $was['gmv'] > 0) {
                $change = round((($now['gmv'] - $was['gmv']) / $was['gmv']) * 100, 1);

                if (abs($change) >= $growth) {
                    $push(['type' => 'sales_change', 'tone' => $change > 0 ? 'good' : 'warn', 'metric' => 'gmv', 'subject' => null, 'module' => 'sales', 'sample' => $now['confirmed'] + $was['confirmed'],
                        'title' => 'Sales '.($change > 0 ? 'rose' : 'fell').' '.abs($change).'%',
                        'body' => 'Confirmed order value was UGX '.number_format($now['gmv']).' against UGX '.number_format($was['gmv']).' in the comparison period.',
                        'figures' => ['current' => $now['gmv'], 'previous' => $was['gmv'], 'change_percent' => $change, 'orders' => $now['confirmed'], 'previous_orders' => $was['confirmed']],
                        'action' => $change > 0 ? 'Find which categories and sources drove it and whether stock can keep up.' : 'Look at cancellations, stock-outs and traffic for the same period.']);
                }
            }

            // 2. Category movement.
            $cat = fn (bool $cmp) => OrderQuery::make($period, $filters, $cmp, 'confirmed')->addSelect(Sql::raw("{$category} as c, count(*) as n"))->groupBy(Sql::raw('c'))->pluck('n', 'c');
            $nowC = $cat(false);
            $wasC = $cat(true);

            foreach ($nowC->keys()->merge($wasC->keys())->unique() as $slug) {
                $a = (int) ($nowC[$slug] ?? 0);
                $b = (int) ($wasC[$slug] ?? 0);

                if (max($a, $b) < $minOrders || $b === 0) {
                    continue;
                }

                $change = round((($a - $b) / $b) * 100, 1);

                if (abs($change) >= $growth) {
                    $name = (string) (config("catalog.categories.{$slug}.name") ?? ($slug ?: 'Uncategorised'));
                    $push(['type' => 'category_change', 'tone' => $change > 0 ? 'good' : 'warn', 'metric' => 'orders_confirmed', 'subject' => (string) $slug, 'module' => 'categories', 'sample' => $a + $b,
                        'title' => "{$name} orders ".($change > 0 ? 'rose' : 'fell').' '.abs($change).'%',
                        'body' => "{$a} confirmed orders against {$b} in the comparison period.",
                        'figures' => ['current' => $a, 'previous' => $b, 'change_percent' => $change],
                        'action' => $change > 0 ? 'Check supply and stock in this category.' : 'Check whether suppliers, prices or stock changed in this category.']);
                }
            }
        }

        // Behavioural rules need tracking to have covered the period.
        $tracked = DB::table('analytics_events')->where('is_internal', false)->where('occurred_at', '<', $period->utcTo())->exists();

        if ($tracked) {
            $views = DB::table('analytics_events')->where('is_internal', false)->where('name', 'product_view')->where('occurred_at', '>=', $period->utcFrom())->where('occurred_at', '<', $period->utcTo())->whereNotNull('product_id')
                ->selectRaw('product_id, count(*) as n')->groupBy('product_id')->having('n', '>=', $min)->orderByDesc('n')->limit(50)->pluck('n', 'product_id');

            if ($views->isNotEmpty()) {
                $names = DB::table('products')->whereIn('id', $views->keys())->get(['id', 'name', 'stock_quantity'])->keyBy('id');
                $ordered = OrderQuery::make($period, $filters, false, 'placed')->whereIn('orders.product_id', $views->keys())->selectRaw('orders.product_id as p, count(*) as n')->groupBy('orders.product_id')->pluck('n', 'p');

                foreach ($views as $pid => $n) {
                    $name = $names[$pid]->name ?? 'Product #'.$pid;

                    if (($ordered[$pid] ?? 0) === 0) {
                        $push(['type' => 'views_no_orders', 'tone' => 'info', 'metric' => 'conversion_rate', 'subject' => (string) $pid, 'module' => 'products', 'sample' => (int) $n,
                            'title' => "{$name} is viewed but not bought", 'body' => "{$n} views and no orders in the period.",
                            'figures' => ['views' => (int) $n, 'orders' => 0], 'action' => 'Review its price, photos and description, and its stock.']);
                    }

                    $stock = $names[$pid]->stock_quantity ?? null;

                    if ($stock !== null && (int) $stock <= 0) {
                        $push(['type' => 'stockout_demand', 'tone' => 'warn', 'metric' => 'availability', 'subject' => (string) $pid, 'module' => 'operations', 'sample' => (int) $n,
                            'title' => "{$name} is out of stock but still being viewed", 'body' => "{$n} views in the period while stock is zero.",
                            'figures' => ['views' => (int) $n, 'stock' => (int) $stock], 'action' => 'Ask the supplier to restock, or confirm the product should stay listed.']);
                    }
                }
            }

            $searches = DB::table('analytics_events')->where('is_internal', false)->where('name', 'search')->where('results', 0)->whereNotNull('term')->where('occurred_at', '>=', $period->utcFrom())->where('occurred_at', '<', $period->utcTo())
                ->selectRaw('term, count(*) as n')->groupBy('term')->having('n', '>=', $unmet)->orderByDesc('n')->limit(20)->get();

            foreach ($searches as $s) {
                $push(['type' => 'unmet_search', 'tone' => 'info', 'metric' => 'search_success', 'subject' => $s->term, 'module' => 'demand', 'sample' => (int) $s->n,
                    'title' => "Customers searched for “{$s->term}” and found nothing", 'body' => "{$s->n} searches with no results in the period.",
                    'figures' => ['searches' => (int) $s->n], 'action' => 'Consider recruiting suppliers or encouraging listings for this.']);
            }

            $sources = DB::table('analytics_sessions')->where('is_internal', false)->where('started_at', '>=', $period->utcFrom())->where('started_at', '<', $period->utcTo())->selectRaw('source, count(*) as n')->groupBy('source')->having('n', '>=', $min)->pluck('n', 'source');

            if ($sources->isNotEmpty()) {
                $credited = DB::table('analytics_attributions')->where('placed_at', '>=', $period->utcFrom())->where('placed_at', '<', $period->utcTo())->selectRaw('last_source as s, count(*) as n')->groupBy('last_source')->pluck('n', 's');

                foreach ($sources as $source => $n) {
                    if (($credited[$source] ?? 0) === 0 && $source !== '') {
                        $label = Identity::label((string) $source);
                        $push(['type' => 'source_no_orders', 'tone' => 'info', 'metric' => 'conversion_rate', 'subject' => (string) $source, 'module' => 'marketing', 'sample' => (int) $n,
                            'title' => "{$label} brought visits but no orders", 'body' => "{$n} sessions and no orders credited in the period.",
                            'figures' => ['sessions' => (int) $n, 'orders' => 0], 'action' => 'Check where these visitors land and whether the audience fits.']);
                    }
                }
            }
        }

        // Requests that nobody answered.
        $noOffer = DB::table('sourcing_requests as r')->leftJoin('request_offers as o', 'o.sourcing_request_id', '=', 'r.id')->whereNull('o.id')->where('r.created_at', '>=', $period->utcFrom())->where('r.created_at', '<', $period->utcTo())->whereNotNull('r.category')
            ->selectRaw('r.category as c, count(*) as n')->groupBy('r.category')->having('n', '>=', $unmet)->orderByDesc('n')->limit(20)->get();

        foreach ($noOffer as $r) {
            $name = (string) (config("catalog.categories.{$r->c}.name") ?? $r->c);
            $push(['type' => 'unmet_request', 'tone' => 'info', 'metric' => 'request_fulfilment', 'subject' => (string) $r->c, 'module' => 'demand', 'sample' => (int) $r->n,
                'title' => "{$name} requests are going unanswered", 'body' => "{$r->n} requests in the period have received no offer.",
                'figures' => ['requests' => (int) $r->n], 'action' => 'Invite suppliers in this category to answer requests.']);
        }

        // Suppliers that cancel often.
        $cancel = OrderQuery::make($period, $filters, false, 'placed')->selectRaw("orders.seller_id as s, max(orders.shop_name) as name, count(*) as n, sum(case when orders.status = 'cancelled' then 1 else 0 end) as c")->groupBy('orders.seller_id')->having('n', '>=', 3)->get();

        foreach ($cancel as $r) {
            if ($r->c / max(1, $r->n) >= 0.3) {
                $push(['type' => 'supplier_cancellations', 'tone' => 'warn', 'metric' => 'cancellation_rate', 'subject' => (string) $r->s, 'module' => 'businesses', 'sample' => (int) $r->n,
                    'title' => ($r->name ?? 'A supplier').' is cancelling many orders', 'body' => "{$r->c} of {$r->n} orders cancelled in the period.",
                    'figures' => ['orders' => (int) $r->n, 'cancelled' => (int) $r->c], 'action' => 'Contact the supplier and check stock and capacity.']);
            }
        }

        // Districts with orders and no supplier.
        $orderDistricts = OrderQuery::make($period, $filters, false, 'confirmed')->join('deliveries as d', 'd.order_id', '=', 'orders.id')->whereNotNull('d.city')->selectRaw('d.city as city, count(*) as n')->groupBy('d.city')->having('n', '>=', $minOrders)->orderByDesc('n')->limit(40)->get();

        foreach ($orderDistricts as $r) {
            $has = DB::table('seller_profiles')->whereRaw('lower(district) = ?', [mb_strtolower((string) $r->city)])->exists() || DB::table('seller_profiles')->whereRaw('lower(town) = ?', [mb_strtolower((string) $r->city)])->exists();

            if (! $has) {
                $push(['type' => 'area_without_suppliers', 'tone' => 'info', 'metric' => 'orders_confirmed', 'subject' => (string) $r->city, 'module' => 'geography', 'sample' => (int) $r->n,
                    'title' => "Orders are going to {$r->city}, where no supplier is based", 'body' => "{$r->n} confirmed orders delivered there in the period.",
                    'figures' => ['orders' => (int) $r->n], 'action' => 'Look for suppliers or brokers in or near this area.']);
            }
        }

        return self::store($found);
    }

    /**
     * @param  list<array<string, mixed>>  $found
     * @return array{found: int, new: int}
     */
    private static function store(array $found): array
    {
        $new = 0;
        $now = CarbonImmutable::now('UTC');

        foreach ($found as $row) {
            $fingerprint = sha1($row['type'].'|'.($row['subject'] ?? '').'|'.$row['period_from'].'|'.$row['period_to']);
            $row['figures'] = json_encode($row['figures'], JSON_UNESCAPED_UNICODE);
            $row['title'] = mb_substr($row['title'], 0, 160);
            $existing = DB::table('analytics_insights')->where('fingerprint', $fingerprint)->first(['id']);

            if ($existing === null) {
                DB::table('analytics_insights')->insert($row + ['fingerprint' => $fingerprint, 'status' => 'new', 'generated_at' => $now]);
                $new++;
            } else {
                DB::table('analytics_insights')->where('id', $existing->id)->update(array_intersect_key($row, array_flip(['tone', 'title', 'body', 'figures', 'sample', 'action'])) + ['generated_at' => $now]);
            }
        }

        return ['found' => count($found), 'new' => $new];
    }
}
