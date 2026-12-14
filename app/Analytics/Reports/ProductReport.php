<?php

namespace App\Analytics\Reports;

use App\Analytics\Filters;
use App\Analytics\Settings;
use App\Analytics\Sql;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class ProductReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'products', 'label' => 'Product Intelligence', 'description' => 'Attention, interest and sales for each original product, and for each trader listing of it.',
            'filters' => ['category', 'subcategory', 'product', 'variant', 'supplier', 'broker', 'availability', 'price_range', 'device'],
            'views' => [
                'best_selling' => 'Best-selling', 'highest_value' => 'Highest-value', 'fastest_growing' => 'Fastest-growing', 'most_viewed' => 'Most viewed',
                'most_wishlisted' => 'Most wishlisted', 'most_carted' => 'Most added to cart', 'highest_converting' => 'Highest converting',
                'attention_no_purchase' => 'Much attention, few purchases', 'declining' => 'Declining sales', 'low_visibility' => 'Low visibility, strong conversion',
                'bought_together' => 'Bought together', 'stockouts' => 'Frequent stockouts', 'cancel_return' => 'High cancellations or returns', 'poor_feedback' => 'Poor customer feedback', 'no_sales' => 'No recorded sales',
            ],
            'basis' => false, 'granularity' => true,
        ];
    }

    /** @return Collection<int, array<string, mixed>> */
    public function productRows(): Collection
    {
        $p = $this->period;
        $f = $this->filters;
        $from = $p->utcFrom();
        $to = $p->utcTo();

        $products = DB::table('products')->leftJoin('seller_profiles as sp', 'sp.user_id', '=', 'products.seller_id')
            ->whereNull('products.archived_at')->where('products.visibility', 'public')
            ->when($f->has('category'), fn ($q) => $q->whereIn('products.category', $f->get('category')))
            ->when($f->has('subcategory'), fn ($q) => $q->whereIn('products.subcategory', $f->get('subcategory')))
            ->when($f->ids('product') !== [], fn ($q) => $q->whereIn('products.id', $f->ids('product')))
            ->when($f->ids('supplier') !== [], fn ($q) => $q->whereIn('products.seller_id', $f->ids('supplier')))
            ->when($f->ids('broker') !== [], fn ($q) => $q->whereIn('products.id', DB::table('broker_listings')->select('product_id')->whereIn('broker_id', $f->ids('broker'))))
            ->when($f->has('price_range'), function ($q) use ($f): void {
                $q->where(function ($w) use ($f): void {
                    foreach ($f->get('price_range') as $r) {
                        if (isset(Filters::PRICE_RANGES[$r])) {
                            [, $lo, $hi] = Filters::PRICE_RANGES[$r];
                            $w->orWhere(fn ($i) => $i->where('products.price', '>=', $lo)->when($hi !== null, fn ($x) => $x->where('products.price', '<', $hi)));
                        }
                    }
                });
            })
            ->when($f->has('availability'), function ($q) use ($f): void {
                $in = in_array('in_stock', $f->get('availability'), true);
                $out = in_array('out_of_stock', $f->get('availability'), true);

                if ($in xor $out) {
                    $q->where(fn ($w) => $in ? $w->whereNull('products.stock_quantity')->orWhere('products.stock_quantity', '>', 0) : $w->where('products.stock_quantity', '<=', 0));
                }
            })
            ->select('products.id', 'products.name', 'products.category', 'products.subcategory', 'products.price', 'products.stock_quantity', 'products.status', 'products.created_at', 'products.seller_id', 'sp.business_name')
            ->limit(5000)->get();

        $ids = $products->pluck('id')->all();

        if ($ids === []) {
            return collect();
        }

        $events = fn ($start, $end) => DB::table('analytics_events')->where('is_internal', false)->whereNotNull('product_id')->whereIn('product_id', $ids)
            ->when($f->has('device'), fn ($q) => $q->whereIn('device', $f->get('device')))
            ->where('occurred_at', '>=', $start)->where('occurred_at', '<', $end);

        $e = $events($from, $to)->selectRaw("product_id,
            sum(case when name='product_impression' then 1 else 0 end) as imp,
            sum(case when name='product_click' then 1 else 0 end) as clicks,
            sum(case when name='product_view' then 1 else 0 end) as views,
            count(distinct case when name='product_view' then visitor_id end) as viewers,
            sum(case when name='wishlist_add' then 1 else 0 end) as wl,
            sum(case when name='wishlist_remove' then 1 else 0 end) as wlr,
            sum(case when name='cart_add' then 1 else 0 end) as cart,
            sum(case when name='cart_remove' then 1 else 0 end) as cartr")->groupBy('product_id')->get()->keyBy('product_id');

        $repeat = DB::query()->fromSub(
            $events($from, $to)->where('name', 'product_view')->whereNotNull('visitor_id')->selectRaw('product_id, visitor_id, count(*) as c')->groupBy('product_id', 'visitor_id')->havingRaw('count(*) >= 2'),
            'r'
        )->selectRaw('product_id, count(*) as n')->groupBy('product_id')->pluck('n', 'product_id');

        $orders = function ($start, $end) use ($ids) {
            return DB::table('orders')->whereIn('product_id', $ids)->where('created_at', '>=', $start)->where('created_at', '<', $end)->selectRaw("product_id,
                count(*) as placed,
                sum(case when status not in ('pending_payment','cancelled') then 1 else 0 end) as confirmed,
                sum(case when status not in ('pending_payment','cancelled') then quantity else 0 end) as units,
                sum(case when status = 'delivered' then quantity else 0 end) as delivered_units,
                sum(case when status not in ('pending_payment','cancelled') then gross_amount else 0 end) as value,
                sum(case when status = 'cancelled' then 1 else 0 end) as cancelled,
                sum(case when status = 'delivered' then 1 else 0 end) as delivered")->groupBy('product_id')->get()->keyBy('product_id');
        };

        $o = $orders($from, $to);
        $oPrev = $p->hasCompare() ? $orders($p->compareUtcFrom(), $p->compareUtcTo()) : collect();

        $returns = DB::table('return_requests as r')->join('orders as o', 'o.id', '=', 'r.order_id')->whereIn('o.product_id', $ids)->whereIn('r.status', ['approved', 'completed'])
            ->where('o.created_at', '>=', $from)->where('o.created_at', '<', $to)->selectRaw('o.product_id, count(distinct r.order_id) as n')->groupBy('o.product_id')->pluck('n', 'product_id');
        $refunds = DB::table('refunds as r')->join('orders as o', 'o.id', '=', 'r.order_id')->whereIn('o.product_id', $ids)->where('r.status', 'completed')
            ->where('o.created_at', '>=', $from)->where('o.created_at', '<', $to)->selectRaw('o.product_id, count(distinct r.order_id) as n')->groupBy('o.product_id')->pluck('n', 'product_id');
        $complaints = DB::table('support_cases as c')->join('orders as o', 'o.id', '=', 'c.order_id')->whereIn('o.product_id', $ids)
            ->where('c.created_at', '>=', $from)->where('c.created_at', '<', $to)->selectRaw('o.product_id, count(*) as n')->groupBy('o.product_id')->pluck('n', 'product_id');
        $stockouts = DB::table('inventory_movements')->whereIn('product_id', $ids)->where('balance_after', '<=', 0)->where('quantity', '<', 0)
            ->where('created_at', '>=', $from)->where('created_at', '<', $to)->selectRaw('product_id, count(*) as n')->groupBy('product_id')->pluck('n', 'product_id');
        // How long each stockout lasted: from the movement that took stock to zero to the next movement that
        // brought it back. Only stockouts whose start was recorded can be measured; nothing is estimated.
        $outHours = [];

        foreach (DB::table('inventory_movements as m')->whereIn('m.product_id', $ids)->where('m.balance_after', '<=', 0)->where('m.quantity', '<', 0)
            ->where('m.created_at', '>=', $from)->where('m.created_at', '<', $to)->limit(5000)
            ->selectRaw('m.product_id, m.created_at as started, (select min(r.created_at) from inventory_movements r where r.product_id = m.product_id and r.id > m.id and r.quantity > 0 and r.balance_after > 0) as ended')->get() as $out) {
            $end = $out->ended !== null ? strtotime((string) $out->ended) : time();
            $outHours[$out->product_id] = ($outHours[$out->product_id] ?? 0) + max(0, $end - strtotime((string) $out->started)) / 3600;
        }

        $ratings = DB::table('product_reviews')->whereIn('product_id', $ids)->where('status', 'published')->selectRaw('product_id, avg(rating) as r, count(*) as n')->groupBy('product_id')->get()->keyBy('product_id');

        return $products->map(function ($pr) use ($e, $repeat, $o, $oPrev, $returns, $refunds, $complaints, $stockouts, $outHours, $ratings): array {
            $ev = $e->get($pr->id);
            $or = $o->get($pr->id);
            $op = $oPrev->get($pr->id);
            $views = (int) ($ev->views ?? 0);
            $confirmed = (int) ($or->confirmed ?? 0);
            $placed = (int) ($or->placed ?? 0);
            $value = (float) ($or->value ?? 0);
            $prevValue = $op !== null ? (float) $op->value : null;
            $rating = $ratings->get($pr->id);

            return $this->shape([
                'id' => $pr->id, 'label' => $pr->name, 'category' => $this->categoryName($pr->category), 'supplier' => $pr->business_name ?? '—',
                'price' => (float) $pr->price, 'stock' => $pr->stock_quantity, 'created' => $pr->created_at,
                'impressions' => (int) ($ev->imp ?? 0), 'clicks' => (int) ($ev->clicks ?? 0), 'views' => $views, 'viewers' => (int) ($ev->viewers ?? 0), 'repeat_viewers' => (int) ($repeat[$pr->id] ?? 0),
                'wishlist' => (int) ($ev->wl ?? 0), 'wishlist_removed' => (int) ($ev->wlr ?? 0), 'cart' => (int) ($ev->cart ?? 0), 'cart_removed' => (int) ($ev->cartr ?? 0),
                'placed' => $placed, 'orders' => $confirmed, 'units' => (int) ($or->units ?? 0), 'delivered_units' => (int) ($or->delivered_units ?? 0), 'value' => $value,
                'conversion' => $views > 0 ? round($confirmed / $views, 4) : null,
                'asp' => (int) ($or->units ?? 0) > 0 ? round($value / (int) $or->units, 2) : null,
                'cancel_rate' => $placed > 0 ? round(((int) ($or->cancelled ?? 0)) / $placed, 4) : null,
                'return_rate' => (int) ($or->delivered ?? 0) > 0 ? round(((int) ($returns[$pr->id] ?? 0)) / (int) $or->delivered, 4) : null,
                'refund_orders' => (int) ($refunds[$pr->id] ?? 0), 'complaints' => (int) ($complaints[$pr->id] ?? 0), 'stockouts' => (int) ($stockouts[$pr->id] ?? 0), 'stockout_hours' => isset($outHours[$pr->id]) ? round($outHours[$pr->id], 1) : null,
                'rating' => $rating !== null ? round((float) $rating->r, 2) : null, 'reviews' => (int) ($rating->n ?? 0),
                'growth' => $prevValue !== null && $prevValue > 0 ? round(($value - $prevValue) / $prevValue * 100, 1) : null,
                'prev_value' => $prevValue,
            ]);
        });
    }

    /**
     * Products paid for in the same checkout. One checkout (a payment group) holds one order line per product, so two products
     * are bought together when their lines share a payment group. Lines of the same underlying product (the supplier's own and
     * any broker listing of it) are one product, so inventory is never counted twice; variants of a product are one product too.
     * Only confirmed orders count (the same definition as every other confirmed figure), and each checkout counts once per pair.
     *
     * @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>}
     */
    private function boughtTogether(): array
    {
        $p = $this->period;
        $statuses = $this->filters->statuses('confirmed') ?? [];
        $chosen = $this->filters->ids('product');
        $inPeriod = fn (string $alias) => fn ($q) => $q->whereNotNull("{$alias}.payment_group_id")->whereIn("{$alias}.status", $statuses)->where("{$alias}.created_at", '>=', $p->utcFrom())->where("{$alias}.created_at", '<', $p->utcTo());

        $checkouts = (int) DB::table('orders as o')->tap($inPeriod('o'))->distinct()->count('o.payment_group_id');
        $multi = (int) DB::query()->fromSub(DB::table('orders as o')->tap($inPeriod('o'))->groupBy('o.payment_group_id')->havingRaw('count(distinct o.product_id) >= 2')->select('o.payment_group_id'), 'multi')->count();

        $pairs = DB::table('orders as a')->join('orders as b', fn ($j) => $j->on('a.payment_group_id', '=', 'b.payment_group_id')->whereColumn('a.product_id', '<', 'b.product_id'))
            ->tap($inPeriod('a'))->tap($inPeriod('b'))
            ->when($chosen !== [], fn ($q) => $q->where(fn ($w) => $w->whereIn('a.product_id', $chosen)->orWhereIn('b.product_id', $chosen)))
            ->selectRaw('a.product_id as p1, b.product_id as p2, count(distinct a.payment_group_id) as n')->groupBy('a.product_id', 'b.product_id')->orderByDesc('n')->orderBy('a.product_id')->limit(100)->get();

        $ids = $pairs->pluck('p1')->merge($pairs->pluck('p2'))->unique()->values()->all();
        $names = DB::table('products')->whereIn('id', $ids)->pluck('name', 'id');
        $alone = DB::table('orders as o')->tap($inPeriod('o'))->whereIn('o.product_id', $ids)->groupBy('o.product_id')->selectRaw('o.product_id as id, count(distinct o.payment_group_id) as n')->pluck('n', 'id');
        $min = 5;

        $rows = $pairs->map(function ($r) use ($names, $alone, $checkouts, $min): array {
            $a = (int) ($alone[$r->p1] ?? 0);
            $b = (int) ($alone[$r->p2] ?? 0);
            $n = (int) $r->n;

            return [
                'label' => ($names[$r->p1] ?? 'Product #'.$r->p1).' + '.($names[$r->p2] ?? 'Product #'.$r->p2),
                'n' => $n, 'first' => $a > 0 ? round($n / $a, 4) : null, 'second' => $b > 0 ? round($n / $b, 4) : null,
                'lift' => $a > 0 && $b > 0 && $checkouts > 0 ? round($n * $checkouts / ($a * $b), 2) : null,
                'sample' => $n >= $min ? 'Enough to note' : 'Too few to rely on',
            ];
        })->all();

        return ['tiles' => [
            $this->tile('Confirmed checkouts', $checkouts, 'count'),
            $this->tile('Checkouts with two or more products', $multi, 'count'),
            $this->tile('Share with two or more', $checkouts > 0 ? round($multi / $checkouts, 4) : null, 'percent'),
            $this->tile('Product pairs seen', count($rows), 'count'),
        ], 'blocks' => [
            $this->bars('Most often bought together', 'count', array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['n']], array_slice($rows, 0, 10)), 'Checkouts that contained both products.'),
            $this->table('Product pairs', [
                $this->col('label', 'Products'), $this->col('n', 'Checkouts together', 'count'), $this->col('first', 'Share of first product’s checkouts', 'percent'), $this->col('second', 'Share of second product’s checkouts', 'percent'),
                $this->col('lift', 'Lift', 'decimal'), $this->col('sample', 'Sample'),
            ], $rows, 'Lift above 1 means the pair occurs more often than chance would give if the two sold independently. A pair seen fewer than '.$min.' times is shown as too few to rely on. It does not change what is recommended or how products are ranked. The supplier’s own listing and broker listings of one product count as that one product, and variants are combined. A cart with several lines of the same product is not a pair.'),
            $multi === 0 ? $this->note('No confirmed checkout in this period contained two different products yet, so there is nothing to compare.', 'info', 'Not enough data') : $this->note('Based on '.$multi.' confirmed checkouts with two or more products.', 'info'),
        ]];
    }

    protected function build(): array
    {
        if ($this->view() === 'bought_together') {
            return $this->boughtTogether();
        }

        $all = $this->productRows();
        $min = Settings::int('insight_min_sample');
        $view = $this->view();
        $tracked = $this->hasBehaviour();
        $avgConv = $this->avgConversion($all);

        $tiles = [
            $this->tile('Products in scope', $all->count(), 'count', null, ['hint' => 'Original products, not listings. Private request-only products are never included.']),
            $this->tile('Product views', $tracked ? $all->sum('views') : null, 'count', null, ['note' => $tracked ? null : 'tracking not started']),
            $this->tile('Unique viewers', $tracked ? $all->sum('viewers') : null, 'count', null, ['hint' => 'Browsers, summed per product; a browser who viewed two products counts in both.']),
            $this->tile('Wishlist adds', $tracked ? $all->sum('wishlist') : null, 'count'),
            $this->tile('Cart adds', $tracked ? $all->sum('cart') : null, 'count'),
            $this->tile('Orders', $all->sum('orders'), 'count', null, ['metric' => 'orders_confirmed']),
            $this->tile('Units sold', $all->sum('units'), 'count', null, ['metric' => 'units']),
            $this->tile('Sales value', $all->sum('value'), 'money', null, ['metric' => 'gmv']),
            $this->tile('View-to-order rate', $tracked ? $avgConv : null, 'percent', null, ['hint' => 'Orders ÷ product views, over products with views.']),
            $this->tile('With no sales', $all->where('orders', 0)->count(), 'count', null, ['go' => ['module' => 'products', 'view' => 'no_sales']]),
        ];

        [$rows, $note] = $this->select($view, $all, $min, $avgConv, $tracked);

        $columns = [
            $this->col('label', 'Product'), $this->col('category', 'Category'), $this->col('supplier', 'Supplier'),
            $this->col('views', 'Views', 'count'), $this->col('viewers', 'Viewers', 'count'), $this->col('wishlist', 'Wishlist', 'count'), $this->col('cart', 'Cart adds', 'count'),
            $this->col('orders', 'Orders', 'count'), $this->col('units', 'Units', 'count'), $this->col('value', 'Value', 'money'), $this->col('conversion', 'View→order', 'percent'),
            $this->col('asp', 'Avg price', 'money'), $this->col('cancel_rate', 'Cancelled', 'percent'), $this->col('return_rate', 'Returned', 'percent'),
            $this->col('stock', 'Stock', 'count'), $this->col('stockouts', 'Stockouts', 'count'), $this->col('stockout_hours', 'Hours out of stock', 'decimal'), $this->col('rating', 'Rating', 'decimal'), $this->col('growth', 'Change', 'delta'),
        ];

        $blocks = [];

        if (! $tracked) {
            $blocks[] = $this->note('Views, wishlist and cart figures appear once tracking has recorded visits. Sales figures below come from orders and are complete.', 'info', 'Behavioural data not started');
        }

        $blocks[] = $this->note($note, 'info', self::meta()['views'][$view]);
        $blocks[] = $this->table(self::meta()['views'][$view], $columns, $rows->values()->all(), 'A product with little attention is not necessarily disliked: it may be hard to find, out of stock or new. Ratings are all-time; every other figure is for the period.', 200, null);

        $single = $this->filters->ids('product');

        if (count($single) === 1) {
            array_push($blocks, ...$this->profile($single[0]));
        }

        return ['tiles' => $tiles, 'blocks' => $blocks];
    }

    /** @param  Collection<int, array<string, mixed>>  $all */
    private function avgConversion(Collection $all): ?float
    {
        $views = $all->where('views', '>', 0);

        return $views->sum('views') > 0 ? round($views->sum('orders') / $views->sum('views'), 4) : null;
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $all
     * @return array{0: Collection<int, array<string, mixed>>, 1: string}
     */
    private function select(string $view, Collection $all, int $min, ?float $avg, bool $tracked): array
    {
        $needsViews = ['most_viewed', 'highest_converting', 'attention_no_purchase', 'low_visibility', 'most_wishlisted', 'most_carted'];

        if (! $tracked && in_array($view, $needsViews, true)) {
            return [collect(), 'This report needs visit tracking, which has not recorded anything yet.'];
        }

        [$rows, $note] = match ($view) {
            'highest_value' => [$all->where('value', '>', 0)->sortByDesc('value'), 'Products by merchandise value on confirmed orders.'],
            'fastest_growing' => [$all->filter(fn ($r) => $r['growth'] !== null && $r['growth'] > 0 && ($r['prev_value'] ?? 0) > 0)->sortByDesc('growth'), 'Value growth against the comparison period. Products with no sales in the comparison period are left out because growth from nothing is undefined.'],
            'most_viewed' => [$all->where('views', '>', 0)->sortByDesc('views'), 'Products by product-page views.'],
            'most_wishlisted' => [$all->where('wishlist', '>', 0)->sortByDesc('wishlist'), 'Products added to wishlists in the period.'],
            'most_carted' => [$all->where('cart', '>', 0)->sortByDesc('cart'), 'Products added to carts in the period.'],
            'highest_converting' => [$all->filter(fn ($r) => $r['views'] >= $min && $r['orders'] > 0)->sortByDesc('conversion'), "Orders ÷ views, for products with at least {$min} views (a smaller sample proves nothing)."],
            'attention_no_purchase' => [$all->filter(fn ($r) => $r['views'] >= $min && ($r['conversion'] ?? 0) < (($avg ?? 0) / 3))->sortByDesc('views'), "At least {$min} views and a view-to-order rate under a third of the marketplace average. Check price, photos, stock and delivery before drawing a conclusion."],
            'declining' => [$all->filter(fn ($r) => $r['growth'] !== null && $r['growth'] < 0 && ($r['prev_value'] ?? 0) > 0)->sortBy('growth'), 'Value change against the comparison period; needs sales in both periods.'],
            'low_visibility' => [$all->filter(fn ($r) => $r['orders'] >= 2 && $r['views'] > 0 && $r['views'] < max(1, $all->median('views')) && ($r['conversion'] ?? 0) > ($avg ?? 0) * 2)->sortByDesc('conversion'), 'Fewer views than the typical product, but a view-to-order rate over twice the marketplace average, with at least two orders. Candidates for more exposure.'],
            'stockouts' => [$all->where('stockouts', '>', 0)->sortByDesc('stockouts'), 'Times stock reached zero in the period (from stock movements). Hours out of stock are measured from the stock movements recorded for them (a stockout still open counts until now); stockouts before movements were recorded cannot be measured.'],
            'cancel_return' => [$all->filter(fn ($r) => $r['placed'] >= 3 && (($r['cancel_rate'] ?? 0) >= 0.3 || ($r['return_rate'] ?? 0) >= 0.2))->sortByDesc('cancel_rate'), 'At least three orders, and 30% or more cancelled or 20% or more of delivered orders returned.'],
            'poor_feedback' => [$all->filter(fn ($r) => $r['reviews'] >= 3 && ($r['rating'] ?? 5) < 3)->sortBy('rating'), 'Average rating under 3 from at least three published reviews. Complaints are counted from support cases on its orders.'],
            'no_sales' => [$all->where('orders', 0)->sortByDesc('views'), 'Products with no confirmed order in the period.'],
            default => [$all->where('orders', '>', 0)->sortByDesc('units'), 'Products by units sold on confirmed orders.'],
        };

        return [$rows->map(fn ($r) => $this->shape($r)), $note];
    }

    /**
     * One product in depth, including who sells it.
     *
     * @return list<array<string, mixed>>
     */
    private function profile(int $id): array
    {
        $p = $this->period;
        $views = DB::table('analytics_events')->where('is_internal', false)->where('product_id', $id)->where('name', 'product_view')->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())
            ->addSelect(Sql::raw(Sql::day('occurred_at')->getValue(DB::connection()->getQueryGrammar()).' as d, count(*) as v'))->groupBy('d')->pluck('v', 'd')->map(fn ($v): float => (float) $v)->all();
        $sales = OrderRows::byDay($p, $this->filters, 'sum(orders.quantity)', 'confirmed');

        $listings = DB::table('broker_listings as l')->join('users as u', 'u.id', '=', 'l.broker_id')->leftJoin('broker_profiles as bp', 'bp.user_id', '=', 'l.broker_id')->where('l.product_id', $id)
            ->select('l.id', 'l.broker_id', 'l.status', 'l.listing_price', Sql::raw('coalesce(bp.display_name, u.name) as trader'))->get();

        $rows = [];
        $own = DB::table('orders')->where('product_id', $id)->whereNull('broker_id')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->whereNotIn('status', ['pending_payment', 'cancelled']);
        $rows[] = ['label' => "Supplier's own listing", 'status' => 'original', 'views' => (int) DB::table('analytics_events')->where('is_internal', false)->where('product_id', $id)->whereNull('listing_id')->where('name', 'product_view')->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())->count(),
            'orders' => (clone $own)->count(), 'units' => (int) (clone $own)->sum('quantity'), 'value' => (float) (clone $own)->sum('gross_amount')];

        foreach ($listings as $l) {
            $ord = DB::table('orders')->where('broker_listing_id', $l->id)->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->whereNotIn('status', ['pending_payment', 'cancelled']);
            $rows[] = ['label' => 'Broker: '.$l->trader, 'status' => $l->status, 'views' => (int) DB::table('analytics_events')->where('is_internal', false)->where('listing_id', $l->id)->where('name', 'product_view')->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())->count(),
                'orders' => (clone $ord)->count(), 'units' => (int) (clone $ord)->sum('quantity'), 'value' => (float) (clone $ord)->sum('gross_amount')];
        }

        $fulfil = DB::table('orders')->where('product_id', $id)->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->selectRaw("sum(case when status = 'delivered' then 1 else 0 end) as d, sum(case when status not in ('pending_payment','cancelled') then 1 else 0 end) as c")->first();

        return [
            $this->seriesBlock('This product: page views per period', 'count', $this->series($views)),
            $this->seriesBlock('This product: units sold per period', 'count', $this->series($sales)),
            $this->table('Original product and each listing of it', [$this->col('label', 'Listing'), $this->col('status', 'Status'), $this->col('views', 'Views', 'count'), $this->col('orders', 'Orders', 'count'), $this->col('units', 'Units', 'count'), $this->col('value', 'Value', 'money')], $rows,
                'The product, its stock and its supplier are counted once. Every trader listing is shown separately; a listing\'s orders are not added to the original again. Supplier fulfilment: '.(int) ($fulfil->d ?? 0).' delivered of '.(int) ($fulfil->c ?? 0).' confirmed.'),
        ];
    }
}
