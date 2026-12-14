<?php

namespace App\Analytics;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Behavioural history that outlives the raw events. Raw events are pruned after the retention period, once their days
 * are summarised into analytics_daily. A day is read from its summary when one exists and from the raw events otherwise,
 * so no day is counted twice and a pruned day is not lost.
 *
 * The summary keeps counts per day, and unique visitors for that one day only. Daily uniques are never added together
 * to make a monthly or yearly figure: a visitor who came on five days would count five times.
 */
final class Behaviour
{
    /**
     * Event counts per Kampala day for one or more event names.
     *
     * @param  list<string>  $names
     * @return array{days: array<string, int>, summarised: int, raw: int}
     */
    public static function eventsByDay(array $names, Period $period, bool $compare = false, ?callable $rawFilter = null): array
    {
        $from = $compare ? $period->compareFrom : $period->from;
        $to = $compare ? $period->compareTo : $period->to;
        $grammar = DB::connection()->getQueryGrammar();
        $day = Sql::day('occurred_at')->getValue($grammar);

        $raw = DB::table('analytics_events')->where('is_internal', false)->whereIn('name', $names)
            ->where('occurred_at', '>=', $compare ? $period->compareUtcFrom() : $period->utcFrom())->where('occurred_at', '<', $compare ? $period->compareUtcTo() : $period->utcTo())
            ->when($rawFilter !== null, $rawFilter)
            ->addSelect(Sql::raw("{$day} as d, count(*) as n"))->groupBy(Sql::raw('d'))->pluck('n', 'd');

        $out = [];

        foreach ($raw as $key => $n) {
            $out[(string) $key] = (int) $n;
        }

        $summary = [];

        // A filtered question (a device, say) is only answerable from the summary when the summary has that split.
        if ($rawFilter === null) {
            $summary = DB::table('analytics_daily')->where('dim', 'all')->whereIn('event', $names)->whereBetween('day', [$from->toDateString(), $to->toDateString()])
                ->addSelect(Sql::raw('day as d, sum(events) as n'))->groupBy(Sql::raw('d'))->pluck('n', 'd');
        }

        $fromSummary = 0;

        foreach ($summary as $key => $n) {
            $out[substr((string) $key, 0, 10)] = (int) $n;
            $fromSummary++;
        }

        return ['days' => $out, 'summarised' => $fromSummary, 'raw' => count($raw)];
    }

    /**
     * Events by one dimension (a source, a search term, a district, an hour...) over a period, from the raw events for the days
     * that still have them and from the daily summary for the days that do not. A day is never counted from both, so pruning
     * does not change a total. Daily unique visitors are not added together across days, so only event counts are returned.
     *
     * @param  list<string>  $names
     * @return array<string, int> key => events, most first
     */
    public static function byDimension(string $dim, array $names, Period $period, int $limit = 25): array
    {
        $columns = ['source' => 'source', 'term' => 'term', 'product' => 'product_id', 'category' => 'category', 'device' => 'device', 'seller' => 'seller_id', 'broker' => 'broker_id', 'banner' => 'banner_id', 'campaign' => 'campaign_id', 'feature' => 'feature', 'placement' => 'placement'];
        $cutoff = self::prunedBefore();
        $from = $period->utcFrom();
        $to = $period->utcTo();
        $out = [];

        $rawFrom = $from;

        if ($cutoff !== null) {
            $boundary = CarbonImmutable::parse($cutoff, Sql::TZ)->startOfDay()->utc();
            $rawFrom = $boundary->gt($from) ? $boundary : $from;
        }

        // The count of each kind of event, which the summary keeps under its "all" split.
        $summaryDim = $dim === 'name' ? 'all' : $dim;

        if ($dim === 'name') {
            $rows = DB::table('analytics_events')->where('is_internal', false)->whereIn('name', $names)->where('occurred_at', '>=', $rawFrom)->where('occurred_at', '<', $to)
                ->selectRaw('name as k, count(*) as n')->groupBy('name')->get();
        } elseif (in_array($dim, ['hour', 'weekday'], true)) {
            $expr = $dim === 'hour' ? Sql::hour('occurred_at') : Sql::weekday('occurred_at');
            $rows = DB::table('analytics_events')->where('is_internal', false)->whereIn('name', $names)->where('occurred_at', '>=', $rawFrom)->where('occurred_at', '<', $to)
                ->select(Sql::raw($expr->getValue(DB::connection()->getQueryGrammar()).' as k, count(*) as n'))->groupBy(Sql::raw('k'))->get();
        } elseif (isset($columns[$dim])) {
            $column = $columns[$dim];
            $rows = DB::table('analytics_events')->where('is_internal', false)->whereIn('name', $names)->whereNotNull($column)->where($column, '!=', '')->where('occurred_at', '>=', $rawFrom)->where('occurred_at', '<', $to)
                ->selectRaw("{$column} as k, count(*) as n")->groupBy($column)->get();
        } elseif ($dim === 'district') {
            $rows = DB::table('analytics_events as e')->join('analytics_sessions as s', 's.session_id', '=', 'e.session_id')->where('e.is_internal', false)->whereIn('e.name', $names)->whereNotNull('s.district')->where('s.district', '!=', '')
                ->where('e.occurred_at', '>=', $rawFrom)->where('e.occurred_at', '<', $to)->selectRaw('lower(trim(s.district)) as k, count(*) as n')->groupBy(Sql::raw('k'))->get();
        } else {
            $rows = collect();
        }

        foreach ($rows as $r) {
            $out[(string) $r->k] = ($out[(string) $r->k] ?? 0) + (int) $r->n;
        }

        if ($cutoff !== null && $rawFrom->gt($from)) {
            $lastSummarised = CarbonImmutable::parse($cutoff, Sql::TZ)->subDay()->toDateString();
            $summary = DB::table('analytics_daily')->where('dim', $summaryDim)->whereIn('event', $names)->where('day', '>=', $from->setTimezone(Sql::TZ)->toDateString())->where('day', '<=', $lastSummarised)
                ->selectRaw($dim === 'name' ? 'event as k, sum(events) as n' : 'dim_key as k, sum(events) as n')->groupBy($dim === 'name' ? 'event' : 'dim_key')->get();

            foreach ($summary as $r) {
                $out[(string) $r->k] = ($out[(string) $r->k] ?? 0) + (int) $r->n;
            }
        }

        if (in_array($dim, ['hour', 'weekday'], true)) {
            ksort($out, SORT_NUMERIC);

            return $out;
        }

        arsort($out);

        return array_slice($out, 0, $limit, true);
    }

    /** The first day whose raw events have been removed, or null when nothing has been pruned. */
    public static function prunedBefore(): ?string
    {
        $first = DB::table('analytics_events')->min('occurred_at');
        $daily = DB::table('analytics_daily')->min('day');

        if ($first === null || $daily === null) {
            return null;
        }

        $rawStart = CarbonImmutable::parse($first, 'UTC')->setTimezone(Sql::TZ)->toDateString();

        return substr((string) $daily, 0, 10) < $rawStart ? $rawStart : null;
    }
}
