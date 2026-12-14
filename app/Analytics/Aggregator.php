<?php

namespace App\Analytics;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Builds the daily summary (analytics_daily) from raw events. A day is rebuilt whole inside one transaction, so running it
 * twice gives the same rows. Reports stay correct without it (they read events directly); the summary keeps long-range
 * trends cheap once raw events are pruned.
 */
final class Aggregator
{
    /** The most days one run rebuilds. */
    public const MAX_DAYS_PER_RUN = 31;

    /** @return int rows written */
    public static function day(CarbonImmutable $day): int
    {
        $from = $day->setTimezone(Sql::TZ)->startOfDay()->utc();
        $to = $from->addDay();
        $key = $day->toDateString();
        $rows = [];
        $dims = ['all' => null, 'category' => 'category', 'device' => 'device', 'placement' => 'placement', 'feature' => 'feature'];

        foreach ($dims as $dim => $column) {
            $query = DB::table('analytics_events')->where('is_internal', false)->where('occurred_at', '>=', $from)->where('occurred_at', '<', $to);

            if ($column !== null) {
                $query->whereNotNull($column)->where($column, '!=', '')->selectRaw("name, {$column} as k, count(*) as n, count(distinct visitor_id) as v")->groupBy('name', $column);
            } else {
                $query->selectRaw("name, '' as k, count(*) as n, count(distinct visitor_id) as v")->groupBy('name');
            }

            foreach ($query->get() as $r) {
                $rows[] = ['day' => $key, 'event' => $r->name, 'dim' => $dim, 'dim_key' => mb_substr((string) $r->k, 0, 80), 'events' => (int) $r->n, 'visitors' => (int) $r->v];
            }
        }

        DB::transaction(function () use ($key, $rows): void {
            DB::table('analytics_daily')->where('day', $key)->delete();

            foreach (array_chunk($rows, 200) as $chunk) {
                DB::table('analytics_daily')->insert($chunk);
            }
        });

        return count($rows);
    }

    /**
     * The last day up to which every day since the first raw event has been summarised, with no gap. Raw events are only
     * ever pruned up to this day, so a run that was skipped or failed in the middle blocks pruning past it.
     */
    public static function summarisedThrough(): ?string
    {
        $first = DB::table('analytics_events')->min('occurred_at');

        if ($first === null) {
            return DB::table('analytics_runs')->where('kind', 'aggregate')->where('status', 'done')->where('dry_run', false)->max('to_day');
        }

        $start = CarbonImmutable::parse($first, 'UTC')->setTimezone(Sql::TZ)->toDateString();
        $through = null;

        foreach (DB::table('analytics_runs')->where('kind', 'aggregate')->where('status', 'done')->where('dry_run', false)->orderBy('from_day')->get(['from_day', 'to_day']) as $run) {
            $runFrom = substr((string) $run->from_day, 0, 10);
            $runTo = substr((string) $run->to_day, 0, 10);

            if ($through === null) {
                if ($runFrom > $start) {
                    return null;
                }

                $through = $runTo;
            } elseif ($runFrom <= CarbonImmutable::parse($through)->addDay()->toDateString()) {
                $through = max($through, $runTo);
            } else {
                break;
            }
        }

        return $through;
    }

    /**
     * Rebuilds a range of days, recording the run. With no range it continues from the last finished day (plus the
     * day before it, which may have been incomplete) up to yesterday, so it catches up after any gap.
     */
    public static function run(?CarbonImmutable $from = null, ?CarbonImmutable $to = null): int
    {
        $today = Period::today();
        $to ??= $today->subDay();

        $catchUp = $from === null;

        if ($from === null) {
            $last = DB::table('analytics_runs')->where('kind', 'aggregate')->where('status', 'done')->where('dry_run', false)->max('to_day');
            $first = DB::table('analytics_events')->min('occurred_at');
            $from = $last !== null ? CarbonImmutable::parse($last, Sql::TZ)->subDay() : ($first !== null ? CarbonImmutable::parse($first, 'UTC')->setTimezone(Sql::TZ)->startOfDay() : $today);
        }

        if ($from->gt($to)) {
            return 0;
        }

        // Catching up after a long gap (no explicit range) is done in slices, so one run never rebuilds months at once. The next
        // scheduled run continues from where this one stopped.
        $slice = $from->addDays(self::MAX_DAYS_PER_RUN - 1);

        if ($catchUp && $slice->lt($to)) {
            $to = $slice;
        }

        $id = DB::table('analytics_runs')->insertGetId(['kind' => 'aggregate', 'status' => 'running', 'from_day' => $from->toDateString(), 'to_day' => $to->toDateString(), 'started_at' => now('UTC')]);
        $rows = 0;

        try {
            for ($d = $from->startOfDay(); $d->lte($to); $d = $d->addDay()) {
                $rows += self::day($d);
            }

            DB::table('analytics_runs')->where('id', $id)->update(['status' => 'done', 'rows' => $rows, 'finished_at' => now('UTC')]);
        } catch (\Throwable $e) {
            DB::table('analytics_runs')->where('id', $id)->update(['status' => 'failed', 'rows' => $rows, 'note' => mb_substr($e->getMessage(), 0, 250), 'finished_at' => now('UTC')]);

            throw $e;
        }

        return $rows;
    }
}
