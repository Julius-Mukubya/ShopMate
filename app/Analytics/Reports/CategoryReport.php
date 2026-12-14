<?php

namespace App\Analytics\Reports;

use App\Analytics\OrderQuery;
use App\Analytics\Settings;
use App\Analytics\Sql;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CategoryReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'categories', 'label' => 'Category Intelligence', 'description' => 'Demand, supply and sales by category and subcategory, and where they are out of balance.',
            'filters' => ['category', 'supplier', 'broker', 'city', 'payment_method', 'channel', 'device', 'price_range'],
            'views' => ['categories' => 'Categories', 'subcategories' => 'Subcategories', 'opportunities' => 'Opportunities and gaps', 'business_types' => 'Business category vs products sold'],
            'basis' => false, 'granularity' => true,
        ];
    }

    /** @return Collection<string, array<string, mixed>> keyed by category (or "category|sub") */
    public function categoryRows(bool $sub = false): Collection
    {
        $p = $this->period;
        $f = $this->filters;
        $dim = $sub ? 'subcategory' : 'category';
        $key = $sub ? Sql::orderSubcategory() : Sql::orderCategory();
        $names = $this->categoryNames();

        $orderRows = function (bool $comparison) use ($key, $p, $f) {
            return OrderQuery::make($p, $f, $comparison, 'placed')->addSelect(Sql::raw("coalesce({$key}, '') as k,
                count(*) as placed,
                sum(case when orders.status not in ('pending_payment','cancelled') then 1 else 0 end) as confirmed,
                sum(case when orders.status not in ('pending_payment','cancelled') then orders.quantity else 0 end) as units,
                sum(case when orders.status not in ('pending_payment','cancelled') then orders.gross_amount else 0 end) as value,
                sum(case when orders.status = 'cancelled' then 1 else 0 end) as cancelled,
                sum(case when orders.status = 'delivered' then 1 else 0 end) as delivered,
                count(distinct case when orders.status not in ('pending_payment','cancelled') then orders.buyer_id end) as buyers"))
                ->groupBy(Sql::raw('k'))->get()->keyBy('k');
        };

        $cur = $orderRows(false);
        $prev = $p->hasCompare() ? $orderRows(true) : collect();

        $evKey = $sub ? (DB::connection()->getDriverName() === 'sqlite' ? "coalesce(category,'') || '|' || coalesce(subcategory,'')" : "concat(coalesce(category,''),'|',coalesce(subcategory,''))") : "coalesce(category,'')";
        $ev = fn ($start, $end) => DB::table('analytics_events')->where('is_internal', false)->where('occurred_at', '>=', $start)->where('occurred_at', '<', $end)
            ->when($f->has('device'), fn ($q) => $q->whereIn('device', $f->get('device')))
            ->selectRaw("{$evKey} as k,
                sum(case when name='product_impression' then 1 else 0 end) as imp,
                sum(case when name='product_view' then 1 else 0 end) as views,
                sum(case when name='search' then 1 else 0 end) as searches,
                sum(case when name='wishlist_add' then 1 else 0 end) as wl,
                sum(case when name='cart_add' then 1 else 0 end) as cart")
            ->groupBy(Sql::raw('k'))->get()->keyBy('k');
        $events = $ev($p->utcFrom(), $p->utcTo());
        $eventsPrev = $p->hasCompare() ? $ev($p->compareUtcFrom(), $p->compareUtcTo()) : collect();

        $supplyKey = $sub ? (DB::connection()->getDriverName() === 'sqlite' ? "coalesce(p.category,'') || '|' || coalesce(p.subcategory,'')" : "concat(coalesce(p.category,''),'|',coalesce(p.subcategory,''))") : "coalesce(p.category,'')";
        $supply = DB::table('products as p')->where('p.status', 'approved')->whereNull('p.archived_at')->where('p.visibility', 'public')
            ->selectRaw("{$supplyKey} as k, count(*) as products, count(distinct p.seller_id) as suppliers,
                sum(case when p.stock_quantity is null or p.stock_quantity > 0 then 1 else 0 end) as in_stock")
            ->groupBy(Sql::raw('k'))->get()->keyBy('k');
        $brokers = DB::table('broker_listings as l')->join('products as p', 'p.id', '=', 'l.product_id')->where('l.status', 'active')->where('p.visibility', 'public')
            ->selectRaw("{$supplyKey} as k, count(*) as listings, count(distinct l.broker_id) as brokers")->groupBy(Sql::raw('k'))->get()->keyBy('k');

        $reqKey = $sub ? (DB::connection()->getDriverName() === 'sqlite' ? "coalesce(category,'') || '|' || coalesce(subcategory,'')" : "concat(coalesce(category,''),'|',coalesce(subcategory,''))") : "coalesce(category,'')";
        $requests = DB::table('sourcing_requests')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())
            ->selectRaw("{$reqKey} as k, count(*) as n, sum(case when not exists (select 1 from request_offers ro where ro.sourcing_request_id = sourcing_requests.id) then 1 else 0 end) as unfulfilled")
            ->groupBy(Sql::raw('k'))->get()->keyBy('k');

        $ratingKey = $sub ? (DB::connection()->getDriverName() === 'sqlite' ? "coalesce(p.category,'') || '|' || coalesce(p.subcategory,'')" : "concat(coalesce(p.category,''),'|',coalesce(p.subcategory,''))") : "coalesce(p.category,'')";
        $ratings = DB::table('product_reviews as r')->join('products as p', 'p.id', '=', 'r.product_id')->where('r.status', 'published')
            ->selectRaw("{$ratingKey} as k, avg(r.rating) as rating, count(*) as n")->groupBy(Sql::raw('k'))->get()->keyBy('k');

        $repeat = DB::query()->fromSub(
            OrderQuery::make($p, $f, false, 'confirmed')->addSelect(Sql::raw("coalesce({$key}, '') as k, orders.buyer_id as b, count(distinct coalesce(orders.payment_group_id, -orders.id)) as c"))->groupBy(Sql::raw('k'), 'orders.buyer_id'),
            'x'
        )->selectRaw('k, count(*) as buyers, sum(case when c >= 2 then 1 else 0 end) as repeaters')->groupBy('k')->get()->keyBy('k');

        $keys = collect([$cur->keys(), $supply->keys(), $events->keys(), $requests->keys()])->flatten()->unique()->filter(fn ($k) => $k !== '' && $k !== '|')->values();
        $totalValue = max(1, (float) $cur->sum('value'));
        $totalViews = max(1, (float) $events->sum('views'));

        return $keys->mapWithKeys(function (string $k) use ($sub, $names, $cur, $prev, $events, $eventsPrev, $supply, $brokers, $requests, $ratings, $repeat, $totalValue, $totalViews): array {
            [$cat, $subName] = $sub ? array_pad(explode('|', $k, 2), 2, '') : [$k, ''];
            $o = $cur->get($k);
            $pv = $prev->get($k);
            $e = $events->get($k);
            $ep = $eventsPrev->get($k);
            $s = $supply->get($k);
            $r = $repeat->get($k);
            $value = (float) ($o->value ?? 0);
            $views = (int) ($e->views ?? 0);
            $placed = (int) ($o->placed ?? 0);

            return [$k => $this->shape([
                'key' => $k, 'label' => $sub ? ($subName !== '' ? $subName : 'Not set').' · '.($names[$cat] ?? $cat) : ($names[$cat] ?? ($cat === '' ? 'Uncategorised' : $cat)),
                'category' => $cat,
                'suppliers' => (int) ($s->suppliers ?? 0), 'brokers' => (int) ($brokers->get($k)->brokers ?? 0), 'products' => (int) ($s->products ?? 0), 'listings' => (int) ($brokers->get($k)->listings ?? 0),
                'availability' => $s !== null && $s->products > 0 ? round($s->in_stock / $s->products, 4) : null,
                'impressions' => (int) ($e->imp ?? 0), 'views' => $views, 'searches' => (int) ($e->searches ?? 0), 'wishlist' => (int) ($e->wl ?? 0), 'cart' => (int) ($e->cart ?? 0),
                'orders' => (int) ($o->confirmed ?? 0), 'units' => (int) ($o->units ?? 0), 'value' => $value,
                'asp' => (int) ($o->units ?? 0) > 0 ? round($value / (int) $o->units, 2) : null,
                'spend_per_buyer' => (int) ($o->buyers ?? 0) > 0 ? round($value / (int) $o->buyers, 2) : null,
                'conversion' => $views > 0 ? round(((int) ($o->confirmed ?? 0)) / $views, 4) : null,
                'repeat' => $r !== null && $r->buyers > 0 ? round($r->repeaters / $r->buyers, 4) : null,
                'growth' => $pv !== null && (float) $pv->value > 0 ? round(($value - (float) $pv->value) / (float) $pv->value * 100, 1) : null,
                'demand_growth' => $ep !== null && (int) $ep->views > 0 ? round(($views - (int) $ep->views) / (int) $ep->views * 100, 1) : null,
                'cancel_rate' => $placed > 0 ? round(((int) $o->cancelled) / $placed, 4) : null,
                'rating' => $ratings->get($k) !== null ? round((float) $ratings->get($k)->rating, 2) : null,
                'requests' => (int) ($requests->get($k)->n ?? 0), 'unfulfilled' => (int) ($requests->get($k)->unfulfilled ?? 0),
                'value_share' => round($value / $totalValue, 4), 'view_share' => round($views / $totalViews, 4),
            ])];
        })->sortByDesc('value');
    }

    protected function build(): array
    {
        $view = $this->view();
        $tracked = $this->hasBehaviour();
        $blocks = [];

        if ($view === 'business_types') {
            return ['tiles' => $this->typeTiles(), 'blocks' => $this->businessTypes()];
        }

        $rows = $this->categoryRows($view === 'subcategories');
        $tiles = [
            $this->tile('Categories with sales', $rows->where('orders', '>', 0)->count(), 'count'),
            $this->tile('Sales value', $rows->sum('value'), 'money', null, ['metric' => 'gmv']),
            $this->tile('Distinct products on sale', $rows->sum('products'), 'count', null, ['hint' => 'Original products. A product listed by many brokers is still one.']),
            $this->tile('Broker listings', $rows->sum('listings'), 'count', null, ['hint' => 'Listings of those products by brokers.']),
            $this->tile('Product requests', $rows->sum('requests'), 'count', null, ['go' => ['module' => 'demand']]),
            $this->tile('Unfulfilled requests', $rows->sum('unfulfilled'), 'count', null, ['tone' => 'warn-up']),
        ];

        if ($view === 'opportunities') {
            return ['tiles' => $tiles, 'blocks' => $this->opportunities($rows, $tracked)];
        }

        if (! $tracked) {
            $blocks[] = $this->note('Impressions, views, searches, wishlist and cart columns are empty until tracking records visits. Supply, sales and request columns are complete.', 'info', 'Behavioural data not started');
        }

        $sub = $view === 'subcategories';
        $blocks[] = $this->bars('Sales value', 'money', $rows->take(10)->map(fn ($r): array => ['label' => $r['label'], 'value' => $r['value'], 'note' => $r['orders'].' orders'])->values()->all());
        $blocks[] = $this->table($sub ? 'Subcategory comparison' : 'Category comparison', [
            $this->col('label', $sub ? 'Subcategory' : 'Category'),
            $this->col('suppliers', 'Suppliers', 'count'), $this->col('brokers', 'Brokers', 'count'), $this->col('products', 'Products', 'count'), $this->col('listings', 'Listings', 'count'), $this->col('availability', 'In stock', 'percent'),
            $this->col('views', 'Views', 'count'), $this->col('searches', 'Searches', 'count'), $this->col('wishlist', 'Wishlist', 'count'), $this->col('cart', 'Cart adds', 'count'),
            $this->col('orders', 'Orders', 'count'), $this->col('units', 'Units', 'count'), $this->col('value', 'Value', 'money'), $this->col('asp', 'Avg price', 'money'), $this->col('spend_per_buyer', 'Spend / buyer', 'money'),
            $this->col('conversion', 'View→order', 'percent'), $this->col('repeat', 'Repeat buyers', 'percent'), $this->col('growth', 'Sales change', 'delta'), $this->col('demand_growth', 'Demand change', 'delta'),
            $this->col('cancel_rate', 'Cancelled', 'percent'), $this->col('rating', 'Rating', 'decimal'), $this->col('requests', 'Requests', 'count'), $this->col('unfulfilled', 'Unfulfilled', 'count'),
        ], $rows->values()->all(), 'Searches count only searches made on a category page (a free-text search is not tied to one category). Sales use the category recorded when the order was placed; supply is today\'s catalogue.');

        $single = $this->filters->get('category');

        if ($view === 'categories' && count($single) === 1) {
            $blocks[] = $this->seriesBlock('Sales value in '.$this->categoryName($single[0]), 'money', $this->series($this->ordersByDay('sum(orders.gross_amount)', 'confirmed'), $this->period->hasCompare() ? $this->ordersByDay('sum(orders.gross_amount)', 'confirmed', true) : null));
        }

        return ['tiles' => $tiles, 'blocks' => $blocks];
    }

    /**
     * @param  Collection<string, array<string, mixed>>  $rows
     * @return array<int, array<string, mixed>>
     */
    private function opportunities(Collection $rows, bool $tracked): array
    {
        $min = Settings::int('insight_min_sample');
        $grow = Settings::int('growth_threshold');
        $demandTotal = $rows->sum(fn ($r) => $r['views'] + $r['searches'] + $r['requests'] + $r['wishlist']);
        $supplyTotal = max(1, $rows->sum('products'));
        $rules = [
            ['High demand', fn ($r) => $this->signals($r) >= $min && $demandTotal > 0 && $this->signals($r) / $demandTotal >= 0.2, 'At least 20% of all demand signals (views, searches, wishlist, requests) and at least '.$min.' signals.'],
            ['High growth', fn ($r) => ($r['growth'] ?? 0) >= $grow && $r['orders'] >= 3, "Sales up {$grow}% or more with at least 3 orders."],
            ['Declining', fn ($r) => ($r['growth'] ?? 0) <= -$grow || ($r['demand_growth'] ?? 0) <= -$grow && $r['views'] >= $min, "Sales or views down {$grow}% or more."],
            ['Underperforming', fn ($r) => $r['products'] >= 3 && $r['orders'] === 0 && $this->signals($r) >= $min, 'At least three products and demand signals, but no orders.'],
            ['Oversupplied', fn ($r) => $r['products'] / $supplyTotal >= 0.25 && $demandTotal > 0 && $this->signals($r) / $demandTotal < 0.1, 'A quarter of the catalogue, under 10% of demand.'],
            ['Too few suppliers', fn ($r) => $r['suppliers'] <= 2 && $this->signals($r) >= $min && $demandTotal > 0 && $this->signals($r) / $demandTotal >= 0.1, 'Two or fewer suppliers and at least 10% of demand.'],
            ['Interest but little available', fn ($r) => $min <= $r['views'] + $r['requests'] && ($r['availability'] ?? 1) < 0.6, 'Strong interest, under 60% of products in stock.'],
            ['Sales concentrated in few businesses', fn ($r) => $r['suppliers'] <= 2 && $r['value'] > 0 && ($r['value_share'] ?? 0) >= 0.2, 'At least 20% of sales and two or fewer suppliers.'],
            ['Needs marketing', fn ($r) => $r['products'] >= 3 && $r['impressions'] + $r['views'] > 0 && ($r['view_share'] ?? 0) < 0.05 && $r['suppliers'] >= 2, 'Several suppliers and products, under 5% of views.'],
        ];

        $out = [];

        foreach ($rules as [$name, $test, $why]) {
            $hit = $rows->filter(fn ($r) => $test($r))->map(fn ($r): array => ['label' => $r['label'], 'products' => $r['products'], 'suppliers' => $r['suppliers'], 'views' => $r['views'], 'requests' => $r['requests'], 'orders' => $r['orders'], 'value' => $r['value'], 'growth' => $r['growth']])->values()->all();

            if ($hit !== []) {
                $out[] = $this->table($name, [$this->col('label', 'Category'), $this->col('products', 'Products', 'count'), $this->col('suppliers', 'Suppliers', 'count'), $this->col('views', 'Views', 'count'), $this->col('requests', 'Requests', 'count'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Value', 'money'), $this->col('growth', 'Sales change', 'delta')], $hit, 'Rule: '.$why.' These are flags to investigate, not conclusions.');
            }
        }

        if ($out === []) {
            $out[] = $this->note('No category meets any of the opportunity rules for this period yet. Rules need at least '.$min.' signals before they flag anything.', 'info', 'Nothing flagged');
        }

        if (! $tracked) {
            array_unshift($out, $this->note('Demand rules that use views and searches wait for tracking data; supply, sales and request rules already apply.', 'info'));
        }

        return $out;
    }

    /** @param  array<string, mixed>  $r */
    private function signals(array $r): int
    {
        return $r['views'] + $r['searches'] + $r['requests'] + $r['wishlist'];
    }

    /** @return list<array<string, mixed>> */
    private function typeTiles(): array
    {
        return [
            $this->tile('Shops with a registered category', DB::table('seller_profiles')->whereNotNull('category')->count(), 'count'),
            $this->tile('Distinct suppliers selling', DB::table('products')->whereNull('archived_at')->where('status', 'approved')->distinct()->count('seller_id'), 'count', null, ['hint' => 'Each business is counted once here, however many categories it sells in.']),
        ];
    }

    /** @return list<array<string, mixed>> */
    private function businessTypes(): array
    {
        $registered = DB::table('seller_profiles')->selectRaw("coalesce(category, 'Not stated') as c, count(*) as n")->groupBy('category')->orderByDesc('n')->get();
        $sells = DB::table('products as p')->join('seller_profiles as sp', 'sp.user_id', '=', 'p.seller_id')->where('p.status', 'approved')->whereNull('p.archived_at')
            ->selectRaw("coalesce(sp.category, 'Not stated') as reg, p.category as sold, count(distinct p.seller_id) as shops, count(*) as products")->groupBy('sp.category', 'p.category')->get();

        $rows = $sells->map(fn ($r): array => ['registered' => (string) $r->reg, 'sold' => $this->categoryName($r->sold), 'shops' => (int) $r->shops, 'products' => (int) $r->products, 'same' => strcasecmp((string) $r->reg, $this->categoryName($r->sold)) === 0 ? 'Same' : 'Different'])->sortByDesc('shops')->values()->all();
        $multi = DB::query()->fromSub(DB::table('products')->where('status', 'approved')->whereNull('archived_at')->selectRaw('seller_id, count(distinct category) as c')->groupBy('seller_id'), 'x')->where('c', '>', 1)->count();

        return [
            $this->bars('Registered business category (each shop once)', 'count', $registered->map(fn ($r): array => ['label' => (string) $r->c, 'value' => (int) $r->n])->all()),
            $this->table('Registered category against the categories a shop actually sells in', [$this->col('registered', 'Registered as'), $this->col('sold', 'Sells products in'), $this->col('shops', 'Shops', 'count'), $this->col('products', 'Products', 'count'), $this->col('same', 'Match')], $rows, $multi.' shops sell in more than one category, so the shop columns add up to more than the number of businesses. Marketplace-wide business counts always count a shop once.'),
        ];
    }
}
