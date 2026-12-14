<?php

namespace App\Analytics\Reports;

use App\Analytics\Identity;
use App\Analytics\Settings;
use App\Analytics\Sql;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CustomerReport extends Report
{
    private const OK = "('pending_payment','cancelled')";

    public static function meta(): array
    {
        return [
            'id' => 'customers', 'label' => 'Customer Intelligence', 'description' => 'Who buys, how often, what they want, and where they drop out. Aggregated: no individual customers are shown.',
            'filters' => ['segment', 'customer_district', 'category', 'product', 'channel', 'device'],
            'views' => ['overview' => 'Behaviour and loyalty', 'segments' => 'Segments', 'funnel' => 'Purchasing funnel', 'cohorts' => 'Cohorts', 'rfm' => 'Recency, frequency, spend', 'interests' => 'Interests and searches'],
            'basis' => false, 'granularity' => true,
        ];
    }

    /**
     * Buyers in the period with their history: occasions and spend in the period, first and last purchase.
     *
     * @return Collection<int|string, array<string, mixed>>
     */
    /** Orders, limited to the customers the customer filters allow (a segment, a district), when any is chosen. */
    private function orders(): Builder
    {
        $scope = $this->filters->customerScope();

        return DB::table('orders')->when($scope !== null, fn ($q) => $q->whereIn('orders.buyer_id', $scope));
    }

    /** @return Collection<int|string, array<string, mixed>> */
    private function buyers(bool $compare = false): Collection
    {
        $from = $compare ? $this->period->compareUtcFrom() : $this->period->utcFrom();
        $to = $compare ? $this->period->compareUtcTo() : $this->period->utcTo();
        $ok = self::OK;

        $inPeriod = $this->orders()->where('created_at', '>=', $from)->where('created_at', '<', $to)->whereRaw("status not in {$ok}")
            ->selectRaw('buyer_id, count(distinct coalesce(payment_group_id, -id)) as occasions, sum(gross_amount) as spend, count(*) as n_lines')->groupBy('buyer_id')->limit(50000)->get()->keyBy('buyer_id');

        if ($inPeriod->isEmpty()) {
            return collect();
        }

        $history = $this->orders()->whereIn('buyer_id', $inPeriod->keys()->all())->whereRaw("status not in {$ok}")
            ->selectRaw('buyer_id, min(created_at) as first, max(case when created_at < ? then created_at end) as last_before, count(distinct coalesce(payment_group_id, -id)) as lifetime_occasions, sum(gross_amount) as lifetime_spend', [$from])
            ->groupBy('buyer_id')->get()->keyBy('buyer_id');

        return $inPeriod->map(function ($r, $id) use ($history, $from): array {
            $h = $history->get($id);

            return $this->shape([
                'occasions' => (int) $r->occasions, 'spend' => (float) $r->spend, 'lines' => (int) $r->n_lines,
                'first' => $h->first, 'last_before' => $h->last_before, 'lifetime_occasions' => (int) $h->lifetime_occasions, 'lifetime_spend' => (float) $h->lifetime_spend,
                'first_time' => (string) $h->first >= $from->toDateTimeString(),
            ]);
        });
    }

    protected function build(): array
    {
        $built = match ($this->view()) {
            'segments' => $this->segments(),
            'funnel' => $this->funnelView(),
            'cohorts' => $this->cohorts(),
            'rfm' => $this->rfm(),
            'interests' => $this->interests(),
            default => $this->overview(),
        };

        // Browsing is recorded per visit, not per account, so a customer filter cannot narrow it.
        if ($this->filters->customerScope() !== null && in_array($this->view(), ['funnel', 'interests'], true)) {
            array_unshift($built['blocks'], $this->note('The customer segment and district you chose apply to purchases. Browsing, searching and funnel steps are recorded per visit, not per account, so this page is not narrowed by them.', 'warn', 'Filter not applied to browsing'));
        }

        return $built;
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function overview(): array
    {
        $p = $this->period;
        $cmp = $p->hasCompare();
        $buyers = $this->buyers();
        $prevBuyers = $cmp ? $this->buyers(true) : collect();
        $tracked = $this->hasBehaviour();
        $inactive = Settings::int('inactive_days');
        $cutoff = $p->utcTo()->subDays($inactive);
        $ok = self::OK;

        $newUsers = Stats::newCustomers($p, false, $this->filters->customerScope());
        $activeUsers = (int) DB::query()->fromSub(
            DB::table('analytics_events')->select('user_id as u')->whereNotNull('user_id')->where('is_internal', false)->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())
                ->union($this->orders()->select('buyer_id as u')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->whereRaw("status not in {$ok}")),
            'x'
        )->distinct()->count('u');
        $returningUsers = (int) DB::table('analytics_events')->where('is_internal', false)->whereNotNull('user_id')->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())
            ->whereIn('user_id', DB::table('users')->select('id')->where('created_at', '<', $p->utcFrom()))->distinct()->count('user_id');
        $never = DB::table('users')->where('role', 'customer')->where('created_at', '<', $p->utcTo())
            ->whereNotExists(fn ($q) => $q->addSelect(Sql::raw('1'))->from('orders')->whereColumn('orders.buyer_id', 'users.id')->whereRaw("orders.status not in {$ok}"))->count();
        $inactiveNow = DB::query()->fromSub($this->orders()->whereRaw("status not in {$ok}")->where('created_at', '<', $p->utcTo())->selectRaw('buyer_id, max(created_at) as last')->groupBy('buyer_id'), 'x')->where('last', '<', $cutoff)->count();

        $count = $buyers->count();
        $firstTime = $buyers->where('first_time', true)->count();
        $repeat = $buyers->filter(fn ($b) => ! $b['first_time'] || $b['occasions'] >= 2)->count();
        $reactivated = $buyers->filter(fn ($b) => $b['last_before'] !== null && $b['last_before'] < $cutoff->toDateTimeString())->count();
        $occasions = $buyers->sum('occasions');
        $spend = $buyers->sum('spend');
        $gap = $this->averageGapDays($buyers->keys()->values()->all());
        $keep = Stats::retention($p, false, $this->filters->customerScope());
        $keepPrev = $cmp ? Stats::retention($p, true, $this->filters->customerScope()) : null;
        $lifetime = $buyers->avg('lifetime_spend');

        $tiles = [
            $this->tile('New customers', $newUsers, 'count', $cmp ? Stats::newCustomers($p, true, $this->filters->customerScope()) : null),
            $this->tile('Returning users', $tracked ? $returningUsers : null, 'count', null, ['hint' => 'Signed-in customers recorded browsing who registered before the period.', 'note' => $tracked ? null : 'tracking not started']),
            $this->tile('Active users', $tracked || $count > 0 ? $activeUsers : null, 'count'),
            $this->tile('Active buyers', $count, 'count', $cmp ? $prevBuyers->count() : null),
            $this->tile('Never purchased', $never, 'count', null, ['hint' => 'Registered customers with no confirmed order, as at the end of the period.']),
            $this->tile('First-time buyers', $firstTime, 'count', $cmp ? $prevBuyers->where('first_time', true)->count() : null),
            $this->tile('Repeat buyers', $repeat, 'count', null, ['metric' => 'repeat_rate', 'hint' => 'Bought before the period, or more than once within it.']),
            $this->tile('Repeat purchase rate', $this->rate($repeat, $count), 'percent', null, ['metric' => 'repeat_rate']),
            $this->tile('Purchases per buyer', $count === 0 ? null : round($occasions / $count, 2), 'decimal', null, ['hint' => 'A purchase is one checkout (a cart paid together counts once).']),
            $this->tile('Average spend per buyer', $count === 0 ? null : round($spend / $count, 2), 'money'),
            $this->tile('Average order value', $buyers->sum('lines') > 0 ? round($spend / $buyers->sum('lines'), 2) : null, 'money', null, ['metric' => 'aov']),
            $this->tile('Delivered sales value', (float) $this->orders()->where('status', 'delivered')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->sum('gross_amount'), 'money', null, ['metric' => 'delivered_value', 'hint' => 'Orders placed in the period that have been delivered.']),
            $this->tile('Days between purchases', $gap, 'decimal', null, ['hint' => 'Average gap between a buyer\'s consecutive purchases, over buyers with more than one.']),
            $this->tile('Retention', $this->rate($keep['kept'], $keep['prior']), 'percent', $keepPrev ? $this->rate($keepPrev['kept'], $keepPrev['prior']) : null, ['metric' => 'retention']),
            $this->tile('Reactivated', $reactivated, 'count', null, ['hint' => "Bought after at least {$inactive} days without a purchase."]),
            $this->tile('Inactive customers', $inactiveNow, 'count', null, ['hint' => "No purchase for {$inactive} days or more, as at the end of the period."]),
            $this->tile('Historical spend per buyer', $lifetime !== null ? round((float) $lifetime, 2) : null, 'money', null, ['hint' => 'All confirmed spending to date by this period\'s buyers (a historical total, not a forecast).']),
        ];

        $blocks = [
            $this->seriesBlock('Buyers over time (distinct per bucket)', 'count', $this->buyersSeries(), 'Each bar is the number of different customers who bought in that bucket; buckets are not added together.'),
        ];

        if ($count === 0) {
            $blocks[] = $this->note('No customer bought in this period.', 'info');
        }

        return ['tiles' => $tiles, 'blocks' => $blocks];
    }

    /**
     * Distinct buyers per bucket (not summed across buckets).
     *
     * @return list<array{label: string, value: int}>
     */
    private function buyersSeries(): array
    {
        $p = $this->period;
        $rows = $this->orders()->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->whereRaw('status not in '.self::OK)
            ->get([Sql::raw(Sql::day('created_at')->getValue(DB::connection()->getQueryGrammar()).' as d'), 'buyer_id']);
        $sets = [];
        $labels = [];

        for ($day = $p->from; $day->lte($p->to); $day = $day->addDay()) {
            [$key, $label] = $this->bucket($day);
            $labels[$key] = $label;
            $sets[$key] ??= [];
        }

        foreach ($rows as $r) {
            [$key] = $this->bucket(CarbonImmutable::parse((string) $r->d, Sql::TZ));
            $sets[$key][$r->buyer_id] = true;
        }

        return array_map(fn (string $k): array => ['label' => $labels[$k], 'value' => count($sets[$k])], array_keys($sets));
    }

    /** @param  array<int, int|string>  $buyerIds */
    private function averageGapDays(array $buyerIds): ?float
    {
        if ($buyerIds === []) {
            return null;
        }

        $rows = $this->orders()->whereIn('buyer_id', array_slice($buyerIds, 0, 5000))->whereRaw('status not in '.self::OK)
            ->selectRaw('buyer_id, coalesce(payment_group_id, -id) as occasion, min(created_at) as at')->groupBy('buyer_id', Sql::raw('coalesce(payment_group_id, -id)'))->orderBy('buyer_id')->limit(100000)->get();
        $gaps = [];

        foreach ($rows->groupBy('buyer_id') as $list) {
            $times = $list->pluck('at')->map(fn ($t) => strtotime((string) $t))->sort()->values();

            for ($i = 1; $i < $times->count(); $i++) {
                $gaps[] = ($times[$i] - $times[$i - 1]) / 86400;
            }
        }

        return $gaps === [] ? null : round(array_sum($gaps) / count($gaps), 1);
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function segments(): array
    {
        $p = $this->period;
        $buyers = $this->buyers();
        $freq = Settings::int('frequent_buyer_orders');
        $inactive = Settings::int('inactive_days');
        $top = max(1, Settings::int('high_spender_percent'));
        $minViews = Settings::int('browse_min_views');
        $spends = $buyers->pluck('spend')->sortDesc()->values();
        $cut = $spends->isEmpty() ? PHP_INT_MAX : $spends[max(0, (int) ceil($spends->count() * $top / 100) - 1)];
        $cutoff = $p->utcTo()->subDays($inactive);
        $tracked = $this->hasBehaviour();
        $exclude = $buyers->keys()->all() ?: [0];

        $browse = $tracked ? DB::query()->fromSub(DB::table('analytics_events')->where('is_internal', false)->where('name', 'product_view')->whereNotNull('user_id')->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())->selectRaw('user_id, count(*) as v')->groupBy('user_id')->havingRaw('count(*) >= ?', [$minViews]), 'v')
            ->whereNotIn('user_id', $exclude)->count() : null;
        $abandon = $tracked ? DB::query()->fromSub(DB::table('analytics_events')->where('is_internal', false)->where('name', 'cart_add')->whereNotNull('user_id')->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())->selectRaw('user_id, count(distinct session_id) as s')->groupBy('user_id')->havingRaw('count(distinct session_id) >= 2'), 'a')
            ->whereNotIn('user_id', $exclude)->count() : null;
        $inactiveNow = DB::query()->fromSub($this->orders()->whereRaw('status not in '.self::OK)->where('created_at', '<', $p->utcTo())->selectRaw('buyer_id, max(created_at) as last')->groupBy('buyer_id'), 'x')->where('last', '<', $cutoff)->count();

        $rows = [
            ['segment' => 'New customers', 'size' => Stats::newCustomers($p, false, $this->filters->customerScope()), 'rule' => 'Customer accounts created in the period.'],
            ['segment' => 'Returning customers', 'size' => $buyers->filter(fn ($b) => ! $b['first_time'])->count(), 'rule' => 'Bought in the period and had bought before it.'],
            ['segment' => 'First-time buyers', 'size' => $buyers->where('first_time', true)->count(), 'rule' => 'Their first ever confirmed order is in the period.'],
            ['segment' => 'Repeat buyers', 'size' => $buyers->filter(fn ($b) => ! $b['first_time'] || $b['occasions'] >= 2)->count(), 'rule' => 'Bought before the period, or more than once in it.'],
            ['segment' => 'Frequent buyers', 'size' => $buyers->filter(fn ($b) => $b['occasions'] >= $freq)->count(), 'rule' => "At least {$freq} purchases in the period (setting)."],
            ['segment' => 'High-spending customers', 'size' => $buyers->filter(fn ($b) => $b['spend'] >= $cut && $b['spend'] > 0)->count(), 'rule' => "Top {$top}% of buyers by spend in the period (setting)."],
            ['segment' => 'Inactive customers', 'size' => $inactiveNow, 'rule' => "Last purchase {$inactive} days or more before the end of the period (setting)."],
            ['segment' => 'Browse without buying', 'size' => $browse, 'rule' => "Signed-in, at least {$minViews} product views in the period and no order (setting)."],
            ['segment' => 'Repeat cart abandoners', 'size' => $abandon, 'rule' => 'Signed-in, added to cart in two or more sessions and bought nothing in the period.'],
        ];

        $blocks = [];

        if (! $tracked) {
            $blocks[] = $this->note('Browsing and cart segments need visit tracking and show as unavailable until it has recorded signed-in activity.', 'info');
        }

        $blocks[] = $this->table('Customer segments', [$this->col('segment', 'Segment'), $this->col('size', 'Customers', 'count'), $this->col('rule', 'Definition')], $rows, 'Segments overlap: a customer can be in several. Only counts are shown, never who they are. Thresholds are set in Analytics Settings.');

        return ['tiles' => [], 'blocks' => $blocks];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function funnelView(): array
    {
        $tracked = $this->hasBehaviour();

        if (! $tracked) {
            return ['tiles' => [], 'blocks' => [$this->unavailable('Purchasing funnel', 'No visits have been recorded yet, so there is nothing to follow. The funnel fills as customers browse and buy.')]];
        }

        $steps = Stats::funnel($this->period, $this->filters);

        $by = fn (string $col) => DB::table('analytics_sessions as s')->where('s.is_internal', false)->where('s.started_at', '>=', $this->period->utcFrom())->where('s.started_at', '<', $this->period->utcTo())
            ->leftJoin('analytics_attributions as a', 'a.session_id', '=', 's.session_id')
            ->addSelect(Sql::raw("coalesce(s.{$col}, 'unknown') as k, count(distinct s.session_id) as sessions, count(distinct a.session_id) as ordered"))->groupBy("s.{$col}")->get()
            ->map(fn ($r): array => ['label' => $col === 'source' ? Identity::label((string) $r->k) : ucfirst((string) $r->k), 'sessions' => (int) $r->sessions, 'ordered' => (int) $r->ordered, 'rate' => $r->sessions > 0 ? round($r->ordered / $r->sessions, 4) : null])->sortByDesc('sessions')->values()->all();

        $cart = $steps[4]['sessions'];
        $checkout = $steps[5]['sessions'];
        $order = $steps[6]['sessions'];

        $tiles = [
            $this->tile('Sessions', $steps[0]['sessions'], 'count'),
            $this->tile('Overall conversion', $steps[0]['sessions'] > 0 ? round($order / $steps[0]['sessions'], 4) : null, 'percent', null, ['metric' => 'conversion_rate']),
            $this->tile('Cart abandonment', $cart > 0 ? round(1 - ($checkout / $cart), 4) : null, 'percent', null, ['metric' => 'cart_abandonment', 'tone' => 'warn-up']),
            $this->tile('Checkout abandonment', $checkout > 0 ? round(1 - ($order / $checkout), 4) : null, 'percent', null, ['metric' => 'checkout_abandonment', 'tone' => 'warn-up']),
        ];

        $table = [$this->col('label', 'Group'), $this->col('sessions', 'Sessions', 'count'), $this->col('ordered', 'With an order', 'count'), $this->col('rate', 'Conversion', 'percent')];

        return ['tiles' => $tiles, 'blocks' => [
            ['type' => 'funnel', 'title' => 'Customer purchasing funnel', 'steps' => $steps, 'note' => 'Each stage counts sessions that reached it after the stage before, within '.Settings::int('conversion_window_days').' days of the session starting. A "buy now" checkout counts as the cart step. Delivery and payment follow an order on separate branches.'],
            $this->table('Conversion by device', $table, $by('device')),
            $this->table('Conversion by marketing source', $table, $by('source')),
            $this->note('Conversion by category or product: apply the category or product filter above and the funnel is recomputed for sessions that touched them. Conversion by geographic area is not possible because a visit has no recorded location.', 'info'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function cohorts(): array
    {
        $ok = self::OK;
        $first = $this->orders()->whereRaw("status not in {$ok}")->min('created_at');

        if ($first === null) {
            return ['tiles' => [], 'blocks' => [$this->unavailable('Customer cohorts', 'No confirmed orders yet.')]];
        }

        $rows = $this->orders()->whereRaw("status not in {$ok}")->where('created_at', '>=', $this->period->utcTo()->subMonths(12))->where('created_at', '<', $this->period->utcTo())
            ->get(['buyer_id', Sql::raw(Sql::day('created_at')->getValue(DB::connection()->getQueryGrammar()).' as d')]);
        $firstEver = $this->orders()->whereRaw("status not in {$ok}")->selectRaw('buyer_id, min(created_at) as f')->groupBy('buyer_id')->pluck('f', 'buyer_id');

        $active = [];

        foreach ($rows as $r) {
            $active[substr((string) $r->d, 0, 7)][$r->buyer_id] = true;
        }

        $cohort = [];

        foreach ($firstEver as $buyer => $f) {
            $cohort[CarbonImmutable::parse((string) $f, 'UTC')->setTimezone(Sql::TZ)->format('Y-m')][] = $buyer;
        }

        ksort($cohort);
        $cohort = array_slice($cohort, -12, null, true);
        $out = [];
        $now = $this->period->to->startOfMonth();

        foreach ($cohort as $month => $members) {
            $start = CarbonImmutable::createFromFormat('Y-m-d', $month.'-01', Sql::TZ);
            $row = ['cohort' => $start->format('M Y'), 'size' => count($members)];

            for ($k = 0; $k <= 5; $k++) {
                $m = $start->addMonths($k);

                if ($m->gt($now)) {
                    $row["m{$k}"] = null;

                    continue;
                }

                $present = 0;

                foreach ($members as $b) {
                    if (isset($active[$m->format('Y-m')][$b])) {
                        $present++;
                    }
                }

                $row["m{$k}"] = round($present / count($members), 4);
            }

            $out[] = $row;
        }

        $cols = [];

        for ($k = 0; $k <= 5; $k++) {
            $cols[] = ['key' => "m{$k}", 'label' => $k === 0 ? 'Month 0' : "Month {$k}"];
        }

        return ['tiles' => [], 'blocks' => [[
            'type' => 'cohort', 'title' => 'Share of each month\'s new buyers who bought again', 'columns' => $cols, 'rows' => $out,
            'note' => 'A cohort is the customers whose first confirmed order was in that month. Blank cells are months that have not happened yet. Only the 12 months up to the end of the period are read for repeat purchases.',
        ]]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function rfm(): array
    {
        $end = $this->period->utcTo();
        $rows = $this->orders()->whereRaw('status not in '.self::OK)->where('created_at', '<', $end)
            ->selectRaw('buyer_id, max(created_at) as last, count(distinct coalesce(payment_group_id, -id)) as freq, sum(gross_amount) as spend')->groupBy('buyer_id')->limit(100000)->get();

        if ($rows->isEmpty()) {
            return ['tiles' => [], 'blocks' => [$this->unavailable('Recency, frequency and spend', 'No confirmed orders yet.')]];
        }

        $rBands = ['Within 30 days' => 30, '31–90 days' => 90, '91–180 days' => 180, 'Over 180 days' => PHP_INT_MAX];
        $fBands = ['1 purchase' => 1, '2 purchases' => 2, '3+ purchases' => PHP_INT_MAX];
        $cells = [];

        foreach ($rows as $r) {
            $days = (int) CarbonImmutable::parse((string) $r->last, 'UTC')->diffInDays($end);
            $rb = collect($rBands)->search(fn ($max) => $days <= $max);
            $fb = collect($fBands)->search(fn ($max) => $r->freq <= $max);
            $cells[$rb][$fb]['n'] = ($cells[$rb][$fb]['n'] ?? 0) + 1;
            $cells[$rb][$fb]['spend'] = ($cells[$rb][$fb]['spend'] ?? 0) + (float) $r->spend;
        }

        $matrix = [];

        foreach (array_keys($rBands) as $rb) {
            $line = ['label' => $rb];

            foreach (array_keys($fBands) as $i => $fb) {
                $n = (int) ($cells[$rb][$fb]['n'] ?? 0);
                $line["f{$i}"] = $n;
                $line["s{$i}"] = $n > 0 ? round($cells[$rb][$fb]['spend'] / $n, 0) : null;
            }

            $matrix[] = $line;
        }

        $cols = [$this->col('label', 'Last purchase')];

        foreach (array_keys($fBands) as $i => $fb) {
            $cols[] = $this->col("f{$i}", "{$fb}: buyers", 'count');
            $cols[] = $this->col("s{$i}", "{$fb}: avg spend", 'money');
        }

        return ['tiles' => [], 'blocks' => [$this->table('Recency, frequency and spend (all buyers up to the end of the period)', $cols, $matrix, 'Real transaction history only. Bands are fixed so groups are comparable; customers are never scored or ranked individually.')]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function interests(): array
    {
        $p = $this->period;
        $tracked = $this->hasBehaviour();
        $cat = 'coalesce('.Sql::json('o.snapshot', 'category').', products.category)';
        $bought = DB::table('orders as o')->join('products', 'products.id', '=', 'o.product_id')->where('o.created_at', '>=', $p->utcFrom())->where('o.created_at', '<', $p->utcTo())->whereRaw('o.status not in '.self::OK)
            ->addSelect(Sql::raw("{$cat} as c, count(distinct o.buyer_id) as n"))->groupBy(Sql::raw('c'))->orderByDesc('n')->limit(10)->get();

        $blocks = [$this->bars('Categories bought (distinct customers)', 'count', $bought->map(fn ($r): array => ['label' => $this->categoryName($r->c), 'value' => (int) $r->n])->all())];

        if (! $tracked) {
            $blocks[] = $this->unavailable('Viewed, searched, wishlisted and carted', 'Needs visit tracking, which has not recorded anything yet.');

            return ['tiles' => [], 'blocks' => $blocks];
        }

        $ev = fn (string $name) => DB::table('analytics_events')->where('is_internal', false)->where('name', $name)->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo());
        $viewed = $ev('product_view')->whereNotNull('category')->selectRaw('category, count(distinct visitor_id) as n')->groupBy('category')->orderByDesc('n')->limit(10)->get();
        $wish = $ev('wishlist_add')->whereNotNull('category')->selectRaw('category, count(*) as n')->groupBy('category')->orderByDesc('n')->limit(10)->get();
        $searches = $ev('search')->whereNotNull('term')->selectRaw('term, count(*) as n, count(distinct visitor_id) as people, sum(case when results = 0 then 1 else 0 end) as none')->groupBy('term')->orderByDesc('n')->limit(25)->get();

        $blocks[] = $this->bars('Categories viewed (distinct browsers)', 'count', $viewed->map(fn ($r): array => ['label' => $this->categoryName($r->category), 'value' => (int) $r->n])->all());
        $blocks[] = $this->bars('Categories wishlisted', 'count', $wish->map(fn ($r): array => ['label' => $this->categoryName($r->category), 'value' => (int) $r->n])->all());
        $blocks[] = $this->table('Top searches', [$this->col('term', 'Search'), $this->col('n', 'Searches', 'count'), $this->col('people', 'Browsers', 'count'), $this->col('none', 'With no results', 'count')], $searches->map(fn ($r): array => ['term' => $r->term, 'n' => (int) $r->n, 'people' => (int) $r->people, 'none' => (int) $r->none])->all(), 'Search terms are cleaned of emails, links and phone numbers before they are stored.');

        return ['tiles' => [], 'blocks' => $blocks];
    }
}
