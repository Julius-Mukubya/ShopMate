<?php

namespace App\Analytics\Reports;

use App\Analytics\OrderQuery;
use App\Analytics\Period;
use App\Analytics\Settings;
use App\Analytics\Sql;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class TimeReport extends Report
{
    private const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    public static function meta(): array
    {
        return [
            'id' => 'time', 'label' => 'Seasonal and Time-Based Intelligence', 'description' => 'When customers buy, search and request, and how periods compare.',
            'filters' => ['category', 'subcategory', 'supplier', 'broker', 'city', 'payment_method', 'device'],
            'views' => ['patterns' => 'Hours, days and heatmaps', 'days' => 'Days of the week and month', 'trends' => 'Trends and year on year', 'seasons' => 'Seasonal periods', 'campaigns' => 'Campaign timing'],
            'basis' => false, 'granularity' => true,
        ];
    }

    protected function build(): array
    {
        return match ($this->view()) {
            'days' => $this->days(),
            'trends' => $this->trends(),
            'seasons' => $this->seasons(),
            'campaigns' => $this->campaignTiming(),
            default => $this->patterns(),
        };
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function patterns(): array
    {
        $p = $this->period;
        $f = $this->filters;
        $q = fn () => OrderQuery::make($p, $f, false, 'confirmed');
        $hour = Sql::hour('orders.created_at')->getValue(DB::connection()->getQueryGrammar());
        $wd = Sql::weekday('orders.created_at')->getValue(DB::connection()->getQueryGrammar());
        $dom = Sql::day('orders.created_at')->getValue(DB::connection()->getQueryGrammar());

        $cells = $q()->addSelect(Sql::raw("{$wd} as w, {$hour} as h, count(*) as n"))->groupBy('w', 'h')->get();
        $total = (int) $cells->sum('n');
        $byHour = array_fill(0, 24, 0);
        $byDay = array_fill(0, 7, 0);
        $grid = array_fill(0, 7, array_fill(0, 24, 0));

        foreach ($cells as $c) {
            $byHour[(int) $c->h] += (int) $c->n;
            $byDay[(int) $c->w] += (int) $c->n;
            $grid[(int) $c->w][(int) $c->h] = (int) $c->n;
        }

        $days = $q()->addSelect(Sql::raw("{$dom} as d, count(*) as n"))->groupBy('d')->get();
        $byMonthDay = array_fill(1, 31, 0);

        foreach ($days as $d) {
            $byMonthDay[(int) substr((string) $d->d, 8, 2)] += (int) $d->n;
        }

        $blocks = [];

        if ($total === 0) {
            $blocks[] = $this->note('No confirmed orders in this period, so there is no pattern to show.', 'info');
        } else {
            $top = collect($byHour)->sortDesc()->take(3);
            $topDay = collect($byDay)->sortDesc()->take(1);
            $blocks[] = $this->note('Busiest hours for orders: '.$top->map(fn ($n, $h) => sprintf('%02d:00 (%d)', $h, $n))->implode(', ').'. Busiest weekday: '.self::DAYS[(int) $topDay->keys()->first()].' ('.$topDay->first().' orders). These are patterns in this period; why they happen is a hypothesis, not a finding.', 'info', 'Observed');
        }

        $blocks[] = $this->bars('Orders by hour of day (Kampala time)', 'count', array_map(fn ($h): array => ['label' => sprintf('%02d:00', $h), 'value' => $byHour[$h]], range(0, 23)), '', 'sequence');
        $blocks[] = $this->bars('Orders by day of week', 'count', array_map(fn ($d): array => ['label' => self::DAYS[$d], 'value' => $byDay[$d]], range(0, 6)), '', 'sequence');
        $blocks[] = $this->bars('Orders by day of month', 'count', array_map(fn ($d): array => ['label' => (string) $d, 'value' => $byMonthDay[$d]], range(1, 31)), 'Add up over every month in the period.', 'sequence');
        $blocks[] = ['type' => 'heatmap', 'title' => 'Order activity: weekday by hour', 'rows' => self::DAYS, 'cols' => array_map(fn ($h): string => sprintf('%02d', $h), range(0, 23)), 'cells' => $grid, 'note' => 'Darker is busier. Each cell counts confirmed orders.'];

        if ($this->hasBehaviour()) {
            $ev = fn (string ...$names) => DB::table('analytics_events')->where('is_internal', false)->whereIn('name', $names)->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())
                ->addSelect(Sql::raw(Sql::weekday('occurred_at')->getValue(DB::connection()->getQueryGrammar()).' as w, '.Sql::hour('occurred_at')->getValue(DB::connection()->getQueryGrammar()).' as h, count(*) as n'))->groupBy('w', 'h')->get();
            $activity = array_fill(0, 7, array_fill(0, 24, 0));

            foreach ($ev('page_view', 'product_view') as $c) {
                $activity[(int) $c->w][(int) $c->h] = (int) $c->n;
            }

            $blocks[] = ['type' => 'heatmap', 'title' => 'Customer activity: weekday by hour (page and product views)', 'rows' => self::DAYS, 'cols' => array_map(fn ($h): string => sprintf('%02d', $h), range(0, 23)), 'cells' => $activity, 'note' => 'Counts page and product views.'];

            $hours = function (string $name) use ($p): array {
                $by = array_fill(0, 24, 0);
                $rows = DB::table('analytics_events')->where('is_internal', false)->where('name', $name)->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())
                    ->addSelect(Sql::raw(Sql::hour('occurred_at')->getValue(DB::connection()->getQueryGrammar()).' as h, count(*) as n'))->groupBy('h')->get();

                foreach ($rows as $r) {
                    $by[(int) $r->h] = (int) $r->n;
                }

                return array_map(fn ($h): array => ['label' => sprintf('%02d:00', $h), 'value' => $by[$h]], range(0, 23));
            };
            $blocks[] = $this->bars('Searches by hour of day', 'count', $hours('search'), '', 'sequence');
        } else {
            $blocks[] = $this->unavailable('Activity and search patterns', 'Page views and searches have not been recorded yet.');
        }

        $reqHour = array_fill(0, 24, 0);

        foreach (DB::table('sourcing_requests')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->addSelect(Sql::raw(Sql::hour('created_at')->getValue(DB::connection()->getQueryGrammar()).' as h, count(*) as n'))->groupBy('h')->get() as $r) {
            $reqHour[(int) $r->h] = (int) $r->n;
        }

        $blocks[] = $this->bars('Product requests by hour of day', 'count', array_map(fn ($h): array => ['label' => sprintf('%02d:00', $h), 'value' => $reqHour[$h]], range(0, 23)), '', 'sequence');

        $dispatch = array_fill(0, 24, 0);

        foreach (DB::table('deliveries')->whereNotNull('dispatched_at')->where('dispatched_at', '>=', $p->utcFrom())->where('dispatched_at', '<', $p->utcTo())->addSelect(Sql::raw(Sql::hour('dispatched_at')->getValue(DB::connection()->getQueryGrammar()).' as h, count(*) as n'))->groupBy('h')->get() as $r) {
            $dispatch[(int) $r->h] = (int) $r->n;
        }

        $blocks[] = $this->bars('Business activity: dispatches by hour of day', 'count', array_map(fn ($h): array => ['label' => sprintf('%02d:00', $h), 'value' => $dispatch[$h]], range(0, 23)), '', 'sequence');

        return ['tiles' => [
            $this->tile('Orders in period', $total, 'count', null, ['metric' => 'orders_confirmed']),
            $this->tile('Busiest hour', $total > 0 ? (int) array_search(max($byHour), $byHour, true) : null, 'hour'),
            $this->tile('Busiest weekday', $total > 0 ? self::DAYS[(int) array_search(max($byDay), $byDay, true)] : null, 'text'),
        ], 'blocks' => $blocks];
    }

    /**
     * Which days are busiest. Weekdays are averaged over how many of each weekday the period actually contains, so a period with
     * five Saturdays and four Mondays is not unfairly tilted toward Saturday.
     *
     * @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>}
     */
    private function days(): array
    {
        $p = $this->period;
        $q = OrderQuery::make($p, $this->filters, false, 'confirmed');
        $grammar = DB::connection()->getQueryGrammar();
        $rows = $q->addSelect(Sql::raw(Sql::day('orders.created_at')->getValue($grammar).' as d, count(*) as n, sum(orders.gross_amount) as v'))->groupBy(Sql::raw('d'))->get();
        $occurrences = array_fill(0, 7, 0);

        for ($day = $p->from; $day->lte($p->to); $day = $day->addDay()) {
            $occurrences[$day->dayOfWeek]++;
        }

        $orders = array_fill(0, 7, 0);
        $value = array_fill(0, 7, 0.0);
        $monthDay = array_fill(1, 31, 0);

        foreach ($rows as $r) {
            $date = CarbonImmutable::parse((string) $r->d);
            $orders[$date->dayOfWeek] += (int) $r->n;
            $value[$date->dayOfWeek] += (float) $r->v;
            $monthDay[$date->day] += (int) $r->n;
        }

        $average = fn (int $d): float => $occurrences[$d] > 0 ? round($orders[$d] / $occurrences[$d], 2) : 0.0;
        $weekendOrders = $orders[0] + $orders[6];
        $weekendDays = $occurrences[0] + $occurrences[6];
        $weekdayOrders = array_sum($orders) - $weekendOrders;
        $weekdayDays = array_sum($occurrences) - $weekendDays;
        $total = array_sum($orders);
        $table = array_map(fn (int $d): array => ['label' => self::DAYS[$d], 'days' => $occurrences[$d], 'orders' => $orders[$d], 'average' => $average($d), 'value' => $value[$d]], range(0, 6));
        $best = (int) (collect(range(0, 6))->filter(fn (int $d): bool => $occurrences[$d] > 0)->sortByDesc($average)->first() ?? 0);

        return ['tiles' => [
            $this->tile('Confirmed orders', $total, 'count', null, ['metric' => 'orders_confirmed']),
            $this->tile('Busiest weekday (average)', $total > 0 ? self::DAYS[$best] : null, 'text'),
            $this->tile('Weekday orders per day', $weekdayDays > 0 ? round($weekdayOrders / $weekdayDays, 2) : null, 'decimal', null, ['hint' => 'Monday to Friday, per day in the period.']),
            $this->tile('Weekend orders per day', $weekendDays > 0 ? round($weekendOrders / $weekendDays, 2) : null, 'decimal', null, ['hint' => 'Saturday and Sunday, per day in the period.']),
        ], 'blocks' => [
            $total === 0 ? $this->note('No confirmed orders in this period, so there is no pattern to show.', 'info') : $this->note('Busiest weekday by average: '.self::DAYS[$best].' ('.$average($best).' orders a day). Averages divide by how many of that weekday fall in the period. Why a day is busier is a hypothesis, not a finding.', 'info', 'Observed'),
            $this->bars('Average orders per day, by weekday', 'decimal', array_map(fn (int $d): array => ['label' => self::DAYS[$d], 'value' => $average($d), 'note' => $orders[$d].' orders over '.$occurrences[$d].' days'], range(0, 6)), 'Weekday totals divided by the number of times that weekday occurs in the period.', 'sequence'),
            $this->bars('Orders by day of month', 'count', array_map(fn (int $d): array => ['label' => (string) $d, 'value' => $monthDay[$d]], range(1, 31)), 'Add up over every month in the period; days 29 to 31 occur less often.', 'sequence'),
            $this->table('Weekdays compared', [$this->col('label', 'Weekday'), $this->col('days', 'Days in period', 'count'), $this->col('orders', 'Orders', 'count'), $this->col('average', 'Orders per day', 'decimal'), $this->col('value', 'Sales value', 'money')], $table, 'Confirmed orders in Kampala time.', 7, 'average'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function trends(): array
    {
        $p = $this->period;
        $f = $this->filters;
        $last = new Period($p->from->subYear(), $p->to->subYear(), null, null, 'custom', 'none');
        $cur = OrderRows::byDay($p, $f, 'sum(orders.gross_amount)', 'confirmed');
        $ly = OrderRows::byDay($last, $f, 'sum(orders.gross_amount)', 'confirmed');
        $hasLast = DB::table('orders')->where('created_at', '<', $last->utcTo())->exists();

        $blocks = [
            $this->seriesBlock('Sales value ('.$this->filters->granularity.' buckets)', 'money', $this->series($cur, $hasLast ? $this->shifted($ly) : null), 'The dashed line is the same dates one year earlier.'),
            $this->seriesBlock('Orders', 'count', $this->series(OrderRows::byDay($p, $f, 'count(*)', 'confirmed'))),
        ];

        $total = array_sum($cur);
        $totalLy = array_sum($ly);

        if (! $hasLast) {
            $blocks[] = $this->unavailable('Year on year', 'There are no orders from a year before this period, so no year-on-year comparison can be made.');
        } else {
            $blocks[] = $this->table('Year on year', [$this->col('label', 'Period'), $this->col('value', 'Sales value', 'money')], [
                ['label' => $p->from->toDateString().' to '.$p->to->toDateString(), 'value' => $total],
                ['label' => $last->from->toDateString().' to '.$last->to->toDateString(), 'value' => $totalLy],
            ], $totalLy > 0 ? 'Change: '.round(($total - $totalLy) / $totalLy * 100, 1).'%.' : 'No sales in the earlier period to compare with.');
        }

        $name = $this->categoryNames();
        $months = [];
        $labels = [];
        $q = OrderQuery::make($p, $f, false, 'confirmed')->addSelect(Sql::raw(Sql::orderCategory().' as c, '.Sql::day('orders.created_at')->getValue(DB::connection()->getQueryGrammar()).' as d, sum(orders.gross_amount) as v'))
            ->groupBy(Sql::raw('c'), 'd')->get();

        foreach ($q as $r) {
            $m = substr((string) $r->d, 0, 7);
            $months[$r->c][$m] = ($months[$r->c][$m] ?? 0) + (float) $r->v;
            $labels[$m] = true;
        }

        ksort($labels);
        $cols = array_keys($labels);
        $rows = array_keys($months);
        $cells = array_map(fn ($c) => array_map(fn ($m) => (float) ($months[$c][$m] ?? 0), $cols), $rows);
        $blocks[] = ['type' => 'heatmap', 'title' => 'Category sales by month', 'rows' => array_map(fn ($c): string => $name[$c] ?? (string) $c, $rows), 'cols' => $cols, 'cells' => $cells, 'money' => true, 'note' => 'Merchandise value on confirmed orders by month of order.'];

        return ['tiles' => [
            $this->tile('Sales value', $total, 'money', $hasLast ? $totalLy : null, ['hint' => 'Compared here with the same dates a year earlier.']),
        ], 'blocks' => $blocks];
    }

    /**
     * Re-key last year's days onto this year's dates so the series line up.
     *
     * @param  array<string, float>  $ly
     * @return array<string, float>
     */
    private function shifted(array $ly): array
    {
        $out = [];

        foreach ($ly as $day => $v) {
            $out[CarbonImmutable::parse($day, Sql::TZ)->addYear()->toDateString()] = $v;
        }

        return $out;
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function seasons(): array
    {
        $first = DB::table('orders')->min('created_at');
        $history = $first === null ? 0 : (int) CarbonImmutable::parse($first, 'UTC')->diffInDays(now());
        $min = Settings::int('min_history_days');
        $f = $this->filters;
        $rows = [];

        if ($first === null || $history < $min) {
            return ['tiles' => [], 'blocks' => [$this->unavailable('Seasonal periods', 'Orders cover '.$history.' days and at least '.$min.' are needed before a seasonal claim is made. Seasonal periods are listed in Analytics Settings and will be measured as history builds.')]];
        }

        $firstYear = (int) CarbonImmutable::parse($first, 'UTC')->setTimezone(Sql::TZ)->format('Y');
        $thisYear = (int) Period::today()->format('Y');

        foreach (Settings::get('seasons') as $s) {
            for ($y = $firstYear; $y <= $thisYear; $y++) {
                $from = CarbonImmutable::createFromFormat('Y-m-d', $y.'-'.$s['from'], Sql::TZ)->startOfDay();
                $to = CarbonImmutable::createFromFormat('Y-m-d', $y.'-'.$s['to'], Sql::TZ)->startOfDay();

                if ($to->lt($from)) {
                    $to = $to->addYear();
                }

                if ($from->gt(Period::today())) {
                    continue;
                }

                $len = $from->diffInDays($to) + 1;
                $window = new Period($from, $to, null, null, 'custom', 'none');
                $before = new Period($from->subDays($len), $from->subDay(), null, null, 'custom', 'none');
                $a = OrderQuery::totals($window, $f);
                $b = OrderQuery::totals($before, $f);
                $perDay = $a['gmv'] / $len;
                $perDayBefore = $b['gmv'] / $len;

                $rows[] = [
                    'label' => $s['name'].' '.$y, 'dates' => $from->toDateString().' to '.$to->toDateString(), 'orders' => $a['confirmed'], 'value' => $a['gmv'], 'before' => $b['gmv'],
                    'change' => $perDayBefore > 0 ? round(($perDay - $perDayBefore) / $perDayBefore * 100, 1) : null,
                ];
            }
        }

        return ['tiles' => [], 'blocks' => [
            $this->note('A season is compared with the same number of days just before it. A rise is an observed pattern. It does not show that the season caused it, and one year of data cannot show that it repeats.', 'info', 'Observed, not explained'),
            $this->table('Configured seasonal periods', [$this->col('label', 'Period'), $this->col('dates', 'Dates'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Sales value', 'money'), $this->col('before', 'Value in the days before', 'money'), $this->col('change', 'Daily change', 'delta')], $rows, 'Dates are set in Analytics Settings. Easter and school terms move each year: edit their dates there.'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function campaignTiming(): array
    {
        $p = $this->period;
        $f = $this->filters;
        $campaigns = DB::table('campaigns')->where('status', 'approved')->whereDate('starts_on', '<=', $p->to->toDateString())->whereDate('ends_on', '>=', $p->from->toDateString())->limit(100)->get();
        $rows = [];

        foreach ($campaigns as $c) {
            $from = CarbonImmutable::parse($c->starts_on, Sql::TZ)->startOfDay();
            $to = CarbonImmutable::parse($c->ends_on, Sql::TZ)->startOfDay();
            $len = $from->diffInDays($to) + 1;
            $ids = DB::table('campaign_product')->where('campaign_id', $c->id)->pluck('product_id')->all();

            if ($ids === []) {
                continue;
            }

            $during = OrderQuery::totals(new Period($from, $to, null, null, 'custom', 'none'), $f);
            $q = fn (Period $per) => OrderQuery::make($per, $f, false, 'confirmed')->whereIn('orders.product_id', $ids);
            $in = new Period($from, $to, null, null, 'custom', 'none');
            $out = new Period($from->subDays($len), $from->subDay(), null, null, 'custom', 'none');
            $a = (float) $q($in)->sum('orders.gross_amount');
            $b = (float) $q($out)->sum('orders.gross_amount');
            $rows[] = ['label' => $c->title, 'dates' => $from->toDateString().' to '.$to->toDateString(), 'during' => $a, 'before' => $b, 'change' => $b > 0 ? round(($a - $b) / $b * 100, 1) : null, 'orders' => (int) $q($in)->count()];
        }

        return ['tiles' => [], 'blocks' => [
            $this->note('Sales of each campaign\'s own products while it ran, against the same number of days before it started. Other things changed too, so this is a comparison, not proof the campaign worked.', 'info', 'Observed'),
            $this->table('Campaign timing', [$this->col('label', 'Campaign'), $this->col('dates', 'Ran'), $this->col('orders', 'Orders', 'count'), $this->col('during', 'Sales during', 'money'), $this->col('before', 'Sales in the days before', 'money'), $this->col('change', 'Change', 'delta')], $rows),
        ]];
    }
}
