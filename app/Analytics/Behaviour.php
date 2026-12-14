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
