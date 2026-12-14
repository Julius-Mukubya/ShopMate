<?php

namespace App\Analytics\Reports;

use App\Analytics\OrderQuery;
use App\Analytics\Period;
use App\Analytics\Sql;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ExecutiveReport extends Report
{
    public static function meta(): array
    {
        return ['id' => 'executive', 'label' => 'Executive Overview', 'description' => 'How the marketplace is doing, compared with the period you choose.', 'filters' => [], 'views' => ['overview' => 'Overview', 'growth' => 'Growth and performance'], 'basis' => false, 'granularity' => true];
    }

    protected function build(): array
    {
        $p = $this->period;
        $f = $this->filters;
        $cmp = $p->hasCompare();
        $now = OrderQuery::totals($p, $f);
        $was = $cmp ? OrderQuery::totals($p, $f, true) : [];
        $prev = fn (string $k) => $cmp ? ($was[$k] ?? null) : null;

        $cancel = Stats::cancellation($p);
        $cancelPrev = $cmp ? Stats::cancellation($p, true) : null;
        $ret = Stats::returns($p);
        $retPrev = $cmp ? Stats::returns($p, true) : null;
        $keep = Stats::retention($p);
        $keepPrev = $cmp ? Stats::retention($p, true) : null;
        $cash = Stats::cash($p, $f);
        $cashPrev = $cmp ? Stats::cash($p, $f, true) : null;
        $ledger = Stats::ledger($p);
        $ledgerPrev = $cmp ? Stats::ledger($p, true) : null;
        $sessions = Stats::sessions($p);
        $sessionsPrev = $cmp ? Stats::sessions($p, true) : null;
        $tracked = $this->hasBehaviour();

        $buyers = Stats::buyers($p);
        $earlier = $buyers->isEmpty() ? 0 : DB::table('orders')->whereIn('buyer_id', $buyers->all())->where('created_at', '<', $p->utcFrom())->whereNotIn('status', ['pending_payment', 'cancelled'])->distinct()->count('buyer_id');

        $activeIn = fn (string $col, $from, $to) => DB::table('orders')->where('created_at', '>=', $from)->where('created_at', '<', $to)->whereNotIn('status', ['pending_payment', 'cancelled'])->whereNotNull($col)->distinct()->count($col);
        $activeCustomers = function ($from, $to): int {
            $a = DB::table('orders')->select('buyer_id as u')->where('created_at', '>=', $from)->where('created_at', '<', $to)->whereNotIn('status', ['pending_payment', 'cancelled']);
            $b = DB::table('analytics_events')->select('user_id as u')->whereNotNull('user_id')->where('is_internal', false)->where('occurred_at', '>=', $from)->where('occurred_at', '<', $to);

            return (int) DB::query()->fromSub($a->union($b), 'x')->distinct()->count('u');
        };

        $requests = fn ($from, $to) => DB::table('sourcing_requests')->where('created_at', '>=', $from)->where('created_at', '<', $to)->count();
        $f1 = [$p->utcFrom(), $p->utcTo()];
        $f2 = $cmp ? [$p->compareUtcFrom(), $p->compareUtcTo()] : null;

        $tiles = [
            $this->tile('Marketplace users', User::query()->count(), 'count', null, ['metric' => null, 'note' => 'all accounts, today', 'go' => ['module' => 'customers']]),
            $this->tile('New customers', Stats::newCustomers($p), 'count', $cmp ? Stats::newCustomers($p, true) : null, ['go' => ['module' => 'customers']]),
            $this->tile('Active customers', $activeCustomers(...$f1), 'count', $f2 ? $activeCustomers(...$f2) : null, ['hint' => 'Signed-in customers who bought or were recorded browsing.', 'go' => ['module' => 'customers']]),
            $this->tile('Active buyers', $now['buyers'], 'count', $prev('buyers'), ['go' => ['module' => 'customers'], 'headline' => true]),
            $this->tile('Returning buyers', $earlier, 'count', null, ['hint' => 'Buyers in the period who had bought before it.', 'go' => ['module' => 'customers']]),
            $this->tile('Active suppliers', $activeIn('seller_id', ...$f1), 'count', $f2 ? $activeIn('seller_id', ...$f2) : null, ['hint' => 'Suppliers with a confirmed order.', 'go' => ['module' => 'businesses']]),
            $this->tile('Active brokers', $activeIn('broker_id', ...$f1), 'count', $f2 ? $activeIn('broker_id', ...$f2) : null, ['go' => ['module' => 'businesses']]),
            $this->tile('Open shops', DB::table('seller_profiles')->where('status', '!=', 'paused')->count(), 'count', null, ['note' => 'today', 'go' => ['module' => 'businesses']]),
            $this->tile('Products on sale', DB::table('products')->whereNull('archived_at')->where('status', 'approved')->where('visibility', 'public')->count(), 'count', null, ['note' => 'distinct products, today', 'go' => ['module' => 'products']]),
            $this->tile('Orders placed', $now['placed'], 'count', $prev('placed'), ['metric' => 'orders_placed', 'go' => ['module' => 'sales'], 'headline' => true]),
            $this->tile('Orders delivered', $now['delivered'], 'count', $prev('delivered'), ['metric' => 'orders_delivered', 'go' => ['module' => 'sales']]),
            $this->tile('Units sold', $now['units'], 'count', $prev('units'), ['metric' => 'units', 'note' => 'confirmed orders', 'go' => ['module' => 'sales']]),
            $this->tile('GMV', $now['gmv'], 'money', $prev('gmv'), ['metric' => 'gmv', 'go' => ['module' => 'sales'], 'headline' => true]),
            $this->tile('Delivered value', $now['delivered_value'], 'money', $prev('delivered_value'), ['metric' => 'delivered_value', 'go' => ['module' => 'financial']]),
            $this->tile('Cash collected', $cash['cod'] + $cash['online'], 'money', $cashPrev ? $cashPrev['cod'] + $cashPrev['online'] : null, ['metric' => 'cash_collected', 'note' => 'not all held by Aire', 'go' => ['module' => 'financial']]),
            $this->tile('Platform revenue', $ledger['platform'], 'money', $ledgerPrev['platform'] ?? null, ['metric' => 'platform_revenue', 'go' => ['module' => 'financial'], 'headline' => true]),
            $this->tile('Average order value', $this->ratio($now['gmv'], $now['confirmed']), 'money', $cmp ? $this->ratio($was['gmv'] ?? 0, $was['confirmed'] ?? 0) : null, ['metric' => 'aov', 'go' => ['module' => 'sales']]),
            $this->tile('Conversion rate', $tracked ? $this->orderSessionRate($p) : null, 'percent', $cmp && $tracked ? $this->orderSessionRate($p->asCompare()) : null, ['metric' => 'conversion_rate', 'note' => $tracked ? 'sessions with an order' : 'tracking not started', 'go' => ['module' => 'customers', 'view' => 'funnel']]),
            $this->tile('Customer retention', $this->rate($keep['kept'], $keep['prior']), 'percent', $keepPrev ? $this->rate($keepPrev['kept'], $keepPrev['prior']) : null, ['metric' => 'retention', 'go' => ['module' => 'customers', 'view' => 'cohorts']]),
            $this->tile('Cancellation rate', $this->rate($cancel['cancelled'], $cancel['placed']), 'percent', $cancelPrev ? $this->rate($cancelPrev['cancelled'], $cancelPrev['placed']) : null, ['metric' => 'cancellation_rate', 'tone' => 'warn-up', 'go' => ['module' => 'operations']]),
            $this->tile('Return rate', $this->rate($ret['returned'], $ret['delivered']), 'percent', $retPrev ? $this->rate($retPrev['returned'], $retPrev['delivered']) : null, ['metric' => 'return_rate', 'tone' => 'warn-up', 'go' => ['module' => 'operations']]),
            $this->tile('Product requests', $requests(...$f1), 'count', $f2 ? $requests(...$f2) : null, ['go' => ['module' => 'demand']]),
            $this->tile('Visits (sessions)', $tracked ? $sessions : null, 'count', $tracked ? $sessionsPrev : null, ['note' => $tracked ? null : 'tracking not started', 'go' => ['module' => 'marketing']]),
        ];

        $growth = $this->series(
            $this->ordersByDay('sum(orders.gross_amount)', 'confirmed'),
            $cmp ? $this->ordersByDay('sum(orders.gross_amount)', 'confirmed', true) : null,
        );
        $orders = $this->series(
            $this->ordersByDay('count(*)', 'placed'),
            $cmp ? $this->ordersByDay('count(*)', 'placed', true) : null,
        );
        $newCustomers = $this->series($this->usersByDay());

        $blocks = [];
        $blocks[] = $this->summary($tiles);
        $blocks[] = $this->seriesBlock('Gross merchandise value', 'money', $growth, 'Confirmed orders by order date.');
        $blocks[] = $this->seriesBlock('Orders placed', 'count', $orders);

        if ($this->view() === 'growth') {
            $blocks[] = $this->seriesBlock('Customer acquisition: new customer accounts', 'count', $newCustomers);
            $categories = array_slice(Breakdown::run('category', $p, $f, 'confirmed'), 0, 8);
            $blocks[] = $this->bars('Fastest-growing categories (change in GMV)', 'delta', array_values(array_filter(array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['growth'], 'note' => $r['orders'].' orders'], $categories), fn (array $i): bool => $i['value'] !== null && $i['value'] > 0)), $p->hasCompare() ? 'Against the comparison period. Only categories that grew are shown.' : 'Choose a comparison period to see growth.');

            if (! $tracked) {
                $blocks[] = $this->unavailable('Visits', 'Behavioural tracking has not recorded any visits yet.');
            }

            return ['tiles' => $tiles, 'blocks' => $blocks];
        }

        $categories = array_slice(Breakdown::run('category', $p, $f, 'confirmed'), 0, 8);
        $blocks[] = $this->bars('Leading categories (GMV)', 'money', array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['value'], 'note' => $r['orders'].' orders'], $categories), 'Open Category Performance for the full comparison.');

        $areas = array_slice(Breakdown::run('area', $p, $f, 'confirmed'), 0, 8);
        $blocks[] = $this->bars('Leading delivery areas (GMV)', 'money', array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['value'], 'note' => $r['orders'].' orders'], $areas), 'Where orders were delivered. Open Regional Performance for every area.');

        if ($tracked) {
            $blocks[] = ['type' => 'funnel', 'title' => 'Customer purchasing funnel (by session)', 'steps' => Stats::funnel($p, $f), 'note' => 'Strictly ordered within the conversion window. Sessions begin when tracking started.'];
        } else {
            $blocks[] = $this->unavailable('Purchasing funnel', 'Behavioural tracking has not recorded any visits yet. It appears as customers browse the marketplace.');
        }

        $blocks[] = $this->attention();

        return ['tiles' => $tiles, 'blocks' => $blocks];
    }

    private function orderSessionRate(Period $p): ?float
    {
        $sessions = Stats::sessions($p);

        if ($sessions === 0) {
            return null;
        }

        $ordered = DB::table('analytics_attributions as a')->join('analytics_sessions as s', 's.session_id', '=', 'a.session_id')
            ->where('s.is_internal', false)->where('s.started_at', '>=', $p->utcFrom())->where('s.started_at', '<', $p->utcTo())
            ->distinct()->count('a.session_id');

        return round($ordered / $sessions, 4);
    }

    /** @return array<string, float> */
    private function usersByDay(): array
    {
        return DB::table('users')->where('role', 'customer')->where('created_at', '>=', $this->period->utcFrom())->where('created_at', '<', $this->period->utcTo())
            ->addSelect(Sql::raw(Sql::day('created_at')->getValue(DB::connection()->getQueryGrammar()).' as d, count(*) as v'))->groupBy('d')->pluck('v', 'd')
            ->map(fn ($v): float => (float) $v)->all();
    }

    /** What changed most, in words. Only changes with enough behind them are mentioned. */
    /**
     * @param  array<int, array<string, mixed>>  $tiles
     * @return array<string, mixed>
     */
    private function summary(array $tiles): array
    {
        if (! $this->period->hasCompare()) {
            return $this->note('Choose a comparison period to see what changed.', 'info', 'Executive summary');
        }

        $lines = [];

        foreach ($tiles as $t) {
            if ($t['delta'] === null || $t['value'] === null || ($t['previous'] ?? 0) < 5 && $t['kind'] !== 'percent' && $t['kind'] !== 'money') {
                continue;
            }

            $threshold = $t['kind'] === 'percent' ? 3 : 10;

            if (abs($t['delta']) >= $threshold) {
                $lines[] = ['score' => abs($t['delta']), 'text' => $t['label'].' '.($t['delta'] > 0 ? 'rose' : 'fell').' '.abs($t['delta']).($t['kind'] === 'percent' ? ' points' : '%').' against the comparison period.'];
            }
        }

        usort($lines, fn ($a, $b) => $b['score'] <=> $a['score']);
        $lines = array_slice(array_column($lines, 'text'), 0, 5);

        return ['type' => 'summary', 'title' => 'Executive summary', 'lines' => $lines === [] ? ['No figure moved by more than the reporting threshold, or there is not enough earlier data to compare.'] : $lines];
    }

    /** @return array<string, mixed> */
    private function attention(): array
    {
        $items = [
            ['label' => 'Orders needing attention', 'value' => DB::table('orders')->whereIn('status', ['needs_attention', 'disputed'])->count(), 'go' => ['module' => 'operations']],
            ['label' => 'Open disputes', 'value' => DB::table('disputes')->whereNotIn('status', ['resolved', 'closed'])->count(), 'go' => ['module' => 'operations']],
            ['label' => 'Products awaiting review', 'value' => DB::table('products')->where('status', 'pending_review')->whereNull('archived_at')->count(), 'go' => ['module' => 'operations']],
            ['label' => 'Business applications waiting', 'value' => DB::table('supplier_applications')->where('status', 'submitted')->count(), 'go' => ['module' => 'operations']],
            ['label' => 'Product requests with no offer', 'value' => DB::table('sourcing_requests')->whereIn('status', ['open'])->count(), 'go' => ['module' => 'demand']],
        ];

        return ['type' => 'attention', 'title' => 'Needs attention now', 'items' => $items, 'note' => 'Counts as of now, regardless of the period.'];
    }
}
