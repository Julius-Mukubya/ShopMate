<?php

namespace App\Analytics\Reports;

use App\Analytics\Settings;
use App\Analytics\Sql;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class BusinessReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'businesses', 'label' => 'Business Intelligence', 'description' => 'How suppliers and brokers are doing: reach, sales, fulfilment and who needs support.',
            'filters' => ['business_type', 'business_category', 'district', 'category'],
            'views' => [
                'top' => 'Highest performing', 'growing' => 'Fastest growing', 'active' => 'Most active', 'traffic' => 'Most customer traffic', 'conversion' => 'Strong conversion',
                'low_activity' => 'Low activity', 'support' => 'Needing support', 'fulfilment' => 'Fulfilment problems', 'low_visibility' => 'Limited visibility', 'onboarding' => 'Onboarding and growth',
            ],
            'basis' => false, 'granularity' => true,
        ];
    }

    private const COUNTED = "('pending_payment','cancelled')";

    /** @return Collection<int, array<string, mixed>> */
    public function businessRows(): Collection
    {
        $p = $this->period;
        $f = $this->filters;
        $types = $f->get('business_type');
        $wantSuppliers = $types === [] || in_array('supplier', $types, true);
        $wantBrokers = $types === [] || in_array('broker', $types, true);
        $from = $p->utcFrom();
        $to = $p->utcTo();
        $notCounted = self::COUNTED;
        $rows = collect();

        $orders = function (string $col, $start, $end) use ($notCounted) {
            return DB::table('orders')->whereNotNull($col)->where('created_at', '>=', $start)->where('created_at', '<', $end)->addSelect(Sql::raw("{$col} as id,
                count(*) as placed,
                sum(case when status not in {$notCounted} then 1 else 0 end) as orders,
                sum(case when status not in {$notCounted} then quantity else 0 end) as units,
                sum(case when status not in {$notCounted} then gross_amount else 0 end) as value,
                sum(case when status = 'delivered' then 1 else 0 end) as delivered,
                sum(case when status = 'cancelled' then 1 else 0 end) as cancelled,
                sum(case when status not in {$notCounted} and broker_id is not null then 1 else 0 end) as via_broker,
                sum(case when status not in {$notCounted} and broker_id is null then 1 else 0 end) as own,
                count(distinct case when status not in {$notCounted} then buyer_id end) as buyers"))->groupBy($col)->get()->keyBy('id');
        };

        $events = function (string $col) use ($from, $to) {
            return DB::table('analytics_events')->where('is_internal', false)->whereNotNull($col)->where('occurred_at', '>=', $from)->where('occurred_at', '<', $to)->addSelect(Sql::raw("{$col} as id,
                sum(case when name='shop_view' then 1 else 0 end) as shop_views,
                count(distinct case when name in ('shop_view','product_view') then visitor_id end) as visitors,
                sum(case when name='product_impression' then 1 else 0 end) as impressions,
                sum(case when name='product_view' then 1 else 0 end) as views"))->groupBy($col)->get()->keyBy('id');
        };

        // The first confirmed order of each buyer: a business that holds it acquired that customer.
        $buyers = DB::table('orders')->where('created_at', '>=', $from)->where('created_at', '<', $to)->whereNotIn('status', ['pending_payment', 'cancelled'])->distinct()->pluck('buyer_id');
        $firsts = $buyers->isEmpty() ? collect() : DB::table('orders')->whereIn('buyer_id', $buyers->all())->whereNotIn('status', ['pending_payment', 'cancelled'])->selectRaw('buyer_id, min(id) as first_id')->groupBy('buyer_id')->pluck('first_id');
        $firstOrders = $firsts->isEmpty() ? collect() : DB::table('orders')->whereIn('id', $firsts->all())->where('created_at', '>=', $from)->where('created_at', '<', $to)->get(['seller_id', 'broker_id']);
        $newBy = fn (string $col) => $firstOrders->whereNotNull($col)->groupBy($col)->map->count();

        $returning = fn (string $col) => DB::table('orders as o')->whereNotNull("o.{$col}")->where('o.created_at', '>=', $from)->where('o.created_at', '<', $to)->whereNotIn('o.status', ['pending_payment', 'cancelled'])
            ->whereRaw(Sql::raw("exists (select 1 from orders e where e.{$col} = o.{$col} and e.buyer_id = o.buyer_id and e.created_at < ? and e.status not in ('pending_payment','cancelled'))"), [$from])
            ->addSelect(Sql::raw("o.{$col} as id, count(distinct o.buyer_id) as n"))->groupBy("o.{$col}")->pluck('n', 'id');

        $dispatch = fn (string $col) => DB::table('deliveries as d')->join('orders as o', 'o.id', '=', 'd.order_id')->whereNotNull("o.{$col}")->whereNotNull('d.dispatched_at')
            ->where('o.created_at', '>=', $from)->where('o.created_at', '<', $to)->limit(20000)->get(["o.{$col} as id", 'o.created_at as placed', 'd.dispatched_at as sent'])
            ->groupBy('id')->map(fn ($g) => round($g->avg(fn ($r) => max(0, strtotime((string) $r->sent) - strtotime((string) $r->placed)) / 3600), 1));

        $complaints = fn (string $col) => DB::table('support_cases as c')->join('orders as o', 'o.id', '=', 'c.order_id')->whereNotNull("o.{$col}")
            ->where('c.created_at', '>=', $from)->where('c.created_at', '<', $to)->addSelect(Sql::raw("o.{$col} as id, count(*) as n"))->groupBy("o.{$col}")->pluck('n', 'id');

        $ordersPrev = fn (string $col) => $p->hasCompare() ? $orders($col, $p->compareUtcFrom(), $p->compareUtcTo()) : collect();

        if ($wantSuppliers) {
            $o = $orders('seller_id', $from, $to);
            $op = $ordersPrev('seller_id');
            $ev = $events('seller_id');
            $new = $newBy('seller_id');
            $ret = $returning('seller_id');
            $disp = $dispatch('seller_id');
            $comp = $complaints('seller_id');
            $products = DB::table('products')->where('status', 'approved')->whereNull('archived_at')->where('visibility', 'public')->selectRaw('seller_id, count(*) as n, sum(coalesce(stock_quantity,0)) as stock')->groupBy('seller_id')->get()->keyBy('seller_id');
            $partners = DB::table('broker_listings')->where('status', 'active')->selectRaw('seller_id, count(distinct broker_id) as n')->groupBy('seller_id')->pluck('n', 'seller_id');
            $ratings = DB::table('product_reviews as r')->join('products as pr', 'pr.id', '=', 'r.product_id')->where('r.status', 'published')->selectRaw('pr.seller_id, avg(r.rating) as r')->groupBy('pr.seller_id')->pluck('r', 'seller_id');
            $campaigns = DB::table('campaigns')->where('created_at', '>=', $from)->where('created_at', '<', $to)->selectRaw('seller_id, count(*) as n')->groupBy('seller_id')->pluck('n', 'seller_id');

            $shops = DB::table('seller_profiles')
                ->when($f->has('district'), fn ($q) => $q->whereIn('district', $f->get('district')))
                ->when($f->has('business_category'), fn ($q) => $q->whereIn('category', $f->get('business_category')))
                ->when($f->has('category'), fn ($q) => $q->whereIn('user_id', DB::table('products')->select('seller_id')->whereIn('category', $f->get('category'))))
                ->get();

            foreach ($shops as $s) {
                $rows->push($this->row('supplier', $s->user_id, $s->business_name, $s->category, trim(($s->town ?? '').', '.($s->district ?? ''), ', '), $s->status, $s->created_at,
                    $o->get($s->user_id), $op->get($s->user_id), $ev->get($s->user_id), (int) ($new[$s->user_id] ?? 0), (int) ($ret[$s->user_id] ?? 0), $disp[$s->user_id] ?? null, (int) ($comp[$s->user_id] ?? 0),
                    (int) ($products[$s->user_id]->n ?? 0), (int) ($products[$s->user_id]->stock ?? 0), (int) ($partners[$s->user_id] ?? 0), isset($ratings[$s->user_id]) ? round((float) $ratings[$s->user_id], 2) : null, (int) ($campaigns[$s->user_id] ?? 0)));
            }
        }

        if ($wantBrokers && ! $f->has('business_category')) {
            $o = $orders('broker_id', $from, $to);
            $op = $ordersPrev('broker_id');
            $ev = $events('broker_id');
            $new = $newBy('broker_id');
            $ret = $returning('broker_id');
            $disp = $dispatch('broker_id');
            $comp = $complaints('broker_id');
            $listings = DB::table('broker_listings')->where('status', 'active')->selectRaw('broker_id, count(*) as n, count(distinct seller_id) as partners')->groupBy('broker_id')->get()->keyBy('broker_id');
            $ratings = DB::table('broker_reviews')->selectRaw('broker_id, avg(rating) as r')->groupBy('broker_id')->pluck('r', 'broker_id');

            $brokers = DB::table('broker_profiles')
                ->when($f->has('district'), fn ($q) => $q->whereIn('district', $f->get('district')))
                ->when($f->has('category'), fn ($q) => $q->whereIn('user_id', DB::table('broker_listings as l')->join('products as pr', 'pr.id', '=', 'l.product_id')->select('l.broker_id')->whereIn('pr.category', $f->get('category'))))
                ->get();

            foreach ($brokers as $b) {
                $rows->push($this->row('broker', $b->user_id, $b->display_name, null, trim(($b->town ?? '').', '.($b->district ?? ''), ', '), $b->status, $b->created_at,
                    $o->get($b->user_id), $op->get($b->user_id), $ev->get($b->user_id), (int) ($new[$b->user_id] ?? 0), (int) ($ret[$b->user_id] ?? 0), $disp[$b->user_id] ?? null, (int) ($comp[$b->user_id] ?? 0),
                    (int) ($listings[$b->user_id]->n ?? 0), 0, (int) ($listings[$b->user_id]->partners ?? 0), isset($ratings[$b->user_id]) ? round((float) $ratings[$b->user_id], 2) : null, 0));
            }
        }

        return $rows;
    }

    /** @return array<string, mixed> */
    private function row(string $type, int $id, ?string $name, ?string $category, string $location, ?string $status, ?string $joined, ?object $o, ?object $op, ?object $ev, int $new, int $returning, ?float $dispatchHours, int $complaints, int $products, int $stock, int $partners, ?float $rating, int $campaigns): array
    {
        $orders = (int) ($o->orders ?? 0);
        $value = (float) ($o->value ?? 0);
        $placed = (int) ($o->placed ?? 0);
        $traffic = (int) ($ev->shop_views ?? 0) + (int) ($ev->views ?? 0);
        $prev = $op !== null ? (float) ($op->value ?? 0) : null;

        return [
            'key' => $type.':'.$id, 'id' => $id, 'type' => ucfirst($type), 'label' => $name ?? '—', 'category' => $category ?? ($type === 'broker' ? 'Broker' : '—'), 'location' => $location !== '' ? $location : '—', 'status' => $status ?? '—', 'joined' => $joined,
            'products' => $products, 'stock' => $stock, 'shop_views' => (int) ($ev->shop_views ?? 0), 'visitors' => (int) ($ev->visitors ?? 0), 'impressions' => (int) ($ev->impressions ?? 0), 'views' => (int) ($ev->views ?? 0),
            'orders' => $orders, 'delivered' => (int) ($o->delivered ?? 0), 'units' => (int) ($o->units ?? 0), 'value' => $value, 'aov' => $orders > 0 ? round($value / $orders, 2) : null,
            'own_orders' => (int) ($o->own ?? 0), 'via_broker' => (int) ($o->via_broker ?? 0),
            'new_customers' => $new, 'returning_customers' => $returning,
            'conversion' => $traffic > 0 ? round($orders / $traffic, 4) : null,
            'cancel_rate' => $placed > 0 ? round(((int) ($o->cancelled ?? 0)) / $placed, 4) : null,
            'fulfilment' => $orders > 0 ? round(((int) ($o->delivered ?? 0)) / $orders, 4) : null,
            'dispatch_hours' => $dispatchHours, 'complaints' => $complaints, 'partners' => $partners, 'rating' => $rating, 'campaigns' => $campaigns,
            'growth' => $prev !== null && $prev > 0 ? round(($value - $prev) / $prev * 100, 1) : null, 'prev' => $prev, 'traffic' => $traffic,
        ];
    }

    protected function build(): array
    {
        $view = $this->view();

        if ($view === 'onboarding') {
            return $this->onboarding();
        }

        $all = $this->businessRows();
        $min = Settings::int('insight_min_sample');
        $tracked = $this->hasBehaviour();
        $active = $all->where('orders', '>', 0);

        $tiles = [
            $this->tile('Businesses in scope', $all->count(), 'count', null, ['hint' => 'Suppliers and brokers. A person who is both appears twice here, once per role.']),
            $this->tile('With confirmed orders', $active->count(), 'count'),
            $this->tile('Without orders', $all->where('orders', 0)->count(), 'count', null, ['hint' => 'No confirmed order in the period.']),
            $this->tile('Orders fulfilled by suppliers', $all->where('type', 'Supplier')->sum('orders'), 'count', null, ['hint' => 'Counted once: every order has exactly one fulfilling supplier.']),
            $this->tile('Orders sold by brokers', $all->where('type', 'Broker')->sum('orders'), 'count', null, ['hint' => 'These are also fulfilled by a supplier, so supplier and broker figures overlap on purpose.']),
            $this->tile('Sales value (suppliers)', $all->where('type', 'Supplier')->sum('value'), 'money', null, ['metric' => 'gmv']),
            $this->tile('Average rating', $all->whereNotNull('rating')->avg('rating') !== null ? round((float) $all->whereNotNull('rating')->avg('rating'), 2) : null, 'decimal'),
            $this->tile('Complaints', $all->sum('complaints'), 'count', null, ['hint' => 'Support cases on their orders in the period.']),
        ];

        [$rows, $note] = match ($view) {
            'growing' => [$all->filter(fn ($r) => ($r['growth'] ?? 0) > 0 && ($r['prev'] ?? 0) > 0)->sortByDesc('growth'), 'Sales value growth against the comparison period, for businesses with sales in both.'],
            'active' => [$all->where('orders', '>', 0)->sortByDesc('orders'), 'Businesses by number of confirmed orders.'],
            'traffic' => [$all->where('traffic', '>', 0)->sortByDesc('traffic'), 'Shop and product page views of the business.'],
            'conversion' => [$all->filter(fn ($r) => $r['traffic'] >= $min && $r['orders'] > 0)->sortByDesc('conversion'), "Orders ÷ page views, for businesses with at least {$min} views."],
            'low_activity' => [$all->filter(fn ($r) => $r['orders'] === 0 && $r['status'] !== 'paused')->sortByDesc('products'), 'Open businesses with no confirmed order in the period.'],
            'support' => [$all->filter(fn ($r) => ($r['cancel_rate'] ?? 0) >= 0.3 || $r['complaints'] >= 3 || ($r['rating'] !== null && $r['rating'] < 3))->sortByDesc('complaints'), 'Cancellation rate of 30% or more, three or more complaints, or an average rating under 3.'],
            'fulfilment' => [$all->filter(fn ($r) => ($r['dispatch_hours'] ?? 0) >= 48 || (($r['fulfilment'] ?? 1) < 0.5 && $r['orders'] >= 3))->sortByDesc('dispatch_hours'), 'Average time to dispatch of two days or more, or under half of confirmed orders delivered (with at least three orders).'],
            'low_visibility' => [$tracked ? $all->filter(fn ($r) => $r['products'] > 0 && $r['traffic'] < 3)->sortBy('traffic') : collect(), $tracked ? 'Businesses with products on sale but fewer than three page views.' : 'This report needs visit tracking, which has not recorded anything yet.'],
            default => [$all->where('value', '>', 0)->sortByDesc('value'), 'Businesses by merchandise value of confirmed orders. A broker\'s sales are also part of its supplier\'s sales.'],
        };

        $blocks = [];

        if (! $tracked) {
            $blocks[] = $this->note('Visits, impressions and conversion appear once tracking has recorded traffic. Sales, fulfilment, ratings and complaints are already complete.', 'info', 'Behavioural data not started');
        }

        $blocks[] = $this->note($note, 'info', self::meta()['views'][$view]);
        $blocks[] = $this->table(self::meta()['views'][$view], [
            $this->col('label', 'Business'), $this->col('type', 'Type'), $this->col('category', 'Registered category'), $this->col('location', 'Location'), $this->col('status', 'Status'),
            $this->col('products', 'Products / listings', 'count'), $this->col('shop_views', 'Shop visits', 'count'), $this->col('visitors', 'Visitors', 'count'), $this->col('views', 'Product views', 'count'),
            $this->col('orders', 'Orders', 'count'), $this->col('own_orders', 'Own storefront', 'count'), $this->col('via_broker', 'Via brokers', 'count'), $this->col('delivered', 'Delivered', 'count'), $this->col('units', 'Units', 'count'), $this->col('value', 'Value', 'money'), $this->col('aov', 'Avg order', 'money'),
            $this->col('new_customers', 'New customers', 'count'), $this->col('returning_customers', 'Returning', 'count'), $this->col('conversion', 'Conversion', 'percent'), $this->col('cancel_rate', 'Cancelled', 'percent'), $this->col('fulfilment', 'Delivered of confirmed', 'percent'), $this->col('dispatch_hours', 'Hours to dispatch', 'decimal'),
            $this->col('rating', 'Rating', 'decimal'), $this->col('complaints', 'Complaints', 'count'), $this->col('partners', 'Partners', 'count'), $this->col('growth', 'Change', 'delta'),
        ], $rows->values()->all(), 'A supplier\'s columns count every order it fulfils (its own storefront plus orders brokers sold). A broker\'s columns count only orders sold through it. Neither changes how earnings or settlements are calculated.');

        return ['tiles' => $tiles, 'blocks' => $blocks];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function onboarding(): array
    {
        $p = $this->period;
        $apps = fn ($from, $to) => DB::table('supplier_applications')->where('status', '!=', 'draft')->where('submitted_at', '>=', $from)->where('submitted_at', '<', $to);
        $cmp = $p->hasCompare();
        $f1 = [$p->utcFrom(), $p->utcTo()];
        $f2 = $cmp ? [$p->compareUtcFrom(), $p->compareUtcTo()] : null;
        $decided = fn ($from, $to) => DB::table('supplier_applications')->where('status', 'approved')->where('decided_at', '>=', $from)->where('decided_at', '<', $to)->count();
        $rejected = fn ($from, $to) => DB::table('supplier_applications')->where('status', 'rejected')->where('decided_at', '>=', $from)->where('decided_at', '<', $to)->count();
        $approvalRate = function ($from, $to) use ($decided, $rejected): ?float {
            $total = $decided($from, $to) + $rejected($from, $to);

            return $total > 0 ? round($decided($from, $to) / $total, 4) : null;
        };
        $decisionDays = function ($from, $to): ?float {
            $rows = DB::table('supplier_applications')->whereIn('status', ['approved', 'rejected'])->whereNotNull('submitted_at')->where('decided_at', '>=', $from)->where('decided_at', '<', $to)->limit(5000)->get(['submitted_at', 'decided_at']);

            return $rows->isEmpty() ? null : round($rows->avg(fn ($r): float => max(0, strtotime((string) $r->decided_at) - strtotime((string) $r->submitted_at)) / 86400), 1);
        };
        $newShops = fn ($from, $to) => DB::table('seller_profiles')->where('created_at', '>=', $from)->where('created_at', '<', $to)->count();
        $newBrokers = fn ($from, $to) => DB::table('broker_profiles')->where('created_at', '>=', $from)->where('created_at', '<', $to)->count();
        $activeSince = $p->utcTo()->subDays(30);
        $active = DB::table('orders')->where('created_at', '>=', $activeSince)->where('created_at', '<', $p->utcTo())->whereNotIn('status', ['pending_payment', 'cancelled']);
        $activeSuppliers = (clone $active)->distinct()->count('seller_id');
        $totalShops = DB::table('seller_profiles')->where('created_at', '<', $p->utcTo())->count();

        $tiles = [
            $this->tile('Applications submitted', (clone $apps(...$f1))->count(), 'count', $f2 ? $apps(...$f2)->count() : null),
            $this->tile('Supplier applications', (clone $apps(...$f1))->where('kind', 'supplier')->count(), 'count'),
            $this->tile('Broker applications', (clone $apps(...$f1))->where('kind', 'broker')->count(), 'count'),
            $this->tile('Approved', $decided(...$f1), 'count', $f2 ? $decided(...$f2) : null),
            $this->tile('Rejected', $rejected(...$f1), 'count', $f2 ? $rejected(...$f2) : null),
            $this->tile('Approval rate', $approvalRate(...$f1), 'percent', $f2 ? $approvalRate(...$f2) : null, ['hint' => 'Approved as a share of the applications decided (approved or rejected) in the period. Applications still waiting are not counted.']),
            $this->tile('Average days to decision', $decisionDays(...$f1), 'decimal', $f2 ? $decisionDays(...$f2) : null, ['hint' => 'From submission to the approval or rejection, for applications decided in the period.']),
            $this->tile('New shops', $newShops(...$f1), 'count', $f2 ? $newShops(...$f2) : null),
            $this->tile('New broker profiles', $newBrokers(...$f1), 'count', $f2 ? $newBrokers(...$f2) : null),
            $this->tile('Active suppliers (30 days)', $activeSuppliers, 'count', null, ['hint' => 'Suppliers with a confirmed order in the 30 days up to the end of the period.']),
            $this->tile('Inactive shops', max(0, $totalShops - $activeSuppliers), 'count', null, ['hint' => 'Shops that existed by the end of the period without a confirmed order in those 30 days.']),
        ];

        $byDay = DB::table('seller_profiles')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->addSelect(Sql::raw(Sql::day('created_at')->getValue(DB::connection()->getQueryGrammar()).' as d, count(*) as v'))->groupBy('d')->pluck('v', 'd')->map(fn ($v): float => (float) $v)->all();
        $submittedByDay = DB::table('supplier_applications')->where('status', '!=', 'draft')->where('submitted_at', '>=', $p->utcFrom())->where('submitted_at', '<', $p->utcTo())->addSelect(Sql::raw(Sql::day('submitted_at')->getValue(DB::connection()->getQueryGrammar()).' as d, count(*) as v'))->groupBy('d')->pluck('v', 'd')->map(fn ($v): float => (float) $v)->all();
        $status = DB::table('supplier_applications')->where('status', '!=', 'draft')->where('submitted_at', '>=', $p->utcFrom())->where('submitted_at', '<', $p->utcTo())->selectRaw('kind, status, count(*) as n')->groupBy('kind', 'status')->get();

        return ['tiles' => $tiles, 'blocks' => [
            $this->seriesBlock('Applications submitted', 'count', $this->series($submittedByDay)),
            $this->seriesBlock('New shops', 'count', $this->series($byDay)),
            $this->table('Applications by outcome', [$this->col('label', 'Type'), $this->col('status', 'Status'), $this->col('n', 'Applications', 'count')], $status->map(fn ($r): array => ['label' => ucfirst((string) $r->kind), 'status' => ucfirst(str_replace('_', ' ', (string) $r->status)), 'n' => (int) $r->n])->all()),
        ]];
    }
}
