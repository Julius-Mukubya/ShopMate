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

    private static function text(RawSql $sql): string
    {
        return $sql->getValue(DB::connection()->getQueryGrammar());
    }

    /** @return int rows written */
    public static function day(CarbonImmutable $day): int
    {
        $from = $day->setTimezone(Sql::TZ)->startOfDay()->utc();
        $to = $from->addDay();
        $key = $day->toDateString();
        $rows = [];
        $dims = ['all' => null, 'category' => 'category', 'device' => 'device', 'placement' => 'placement', 'feature' => 'feature',
            'source' => 'source', 'term' => 'term', 'product' => 'product_id', 'seller' => 'seller_id', 'broker' => 'broker_id', 'banner' => 'banner_id', 'campaign' => 'campaign_id'];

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

        // Time demand (Kampala hour and weekday) and the shopper's area, which lives on the session rather than on the event.
        foreach (['hour' => self::text(Sql::hour('occurred_at')), 'weekday' => self::text(Sql::weekday('occurred_at'))] as $dim => $expr) {
            foreach (DB::table('analytics_events')->where('is_internal', false)->where('occurred_at', '>=', $from)->where('occurred_at', '<', $to)
                ->select(Sql::raw("name, {$expr} as k, count(*) as n, count(distinct visitor_id) as v"))->groupBy('name', Sql::raw('k'))->get() as $r) {
                $rows[] = ['day' => $key, 'event' => $r->name, 'dim' => $dim, 'dim_key' => (string) $r->k, 'events' => (int) $r->n, 'visitors' => (int) $r->v];
            }
        }

        foreach (DB::table('analytics_events as e')->join('analytics_sessions as s', 's.session_id', '=', 'e.session_id')->where('e.is_internal', false)->where('e.occurred_at', '>=', $from)->where('e.occurred_at', '<', $to)
            ->whereNotNull('s.district')->where('s.district', '!=', '')->selectRaw('e.name as name, lower(trim(s.district)) as k, count(*) as n, count(distinct e.visitor_id) as v')->groupBy('e.name', Sql::raw('k'))->get() as $r) {
            $rows[] = ['day' => $key, 'event' => $r->name, 'dim' => 'district', 'dim_key' => mb_substr((string) $r->k, 0, 80), 'events' => (int) $r->n, 'visitors' => (int) $r->v];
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
     * Days in a range that have no summary at all, as Kampala dates. A day with raw events but no summary is not missing from
     * the reports (they read raw events) but will be lost to pruning if it is never summarised; a day with neither is a real gap.
     *
     * @return array{summarised: int, raw_only: list<string>, empty: list<string>}
     */
    public static function coverage(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $summarised = DB::table('analytics_daily')->whereBetween('day', [$from->toDateString(), $to->toDateString()])->distinct()->pluck('day')->map(fn ($d): string => substr((string) $d, 0, 10))->flip();
        $raw = DB::table('analytics_events')->where('occurred_at', '>=', $from->startOfDay()->setTimezone(Sql::TZ)->utc())->where('occurred_at', '<', $to->addDay()->startOfDay()->setTimezone(Sql::TZ)->utc())
            ->select(Sql::raw(self::text(Sql::day('occurred_at')).' as d'))->distinct()->pluck('d')->map(fn ($d): string => substr((string) $d, 0, 10))->flip();
        $rawOnly = [];
        $empty = [];

        for ($d = $from->startOfDay(); $d->lte($to); $d = $d->addDay()) {
            $k = $d->toDateString();

            if ($summarised->has($k)) {
                continue;
            }

            if ($raw->has($k)) {
                $rawOnly[] = $k;
            } else {
                $empty[] = $k;
            }
        }

        return ['summarised' => $summarised->count(), 'raw_only' => $rawOnly, 'empty' => $empty];
    }

    /**
     * What is actually held for each kind of event: the days with detailed (raw) events, the days with a daily summary, and the
     * days that have detail but no summary yet (which pruning would lose). Worked out from the stored rows only.
     *
     * @return list<array<string, mixed>>
     */
    public static function metricCoverage(): array
    {
        $day = self::text(Sql::day('occurred_at'));
        $raw = [];

        foreach (DB::table('analytics_events')->where('is_internal', false)->select(Sql::raw("name, {$day} as d"))->distinct()->get() as $r) {
            $raw[$r->name][] = substr((string) $r->d, 0, 10);
        }

        $summary = [];

        foreach (DB::table('analytics_daily')->where('dim', 'all')->select('event', 'day')->distinct()->get() as $r) {
            $summary[$r->event][] = substr((string) $r->day, 0, 10);
        }

        $rows = [];

        foreach (array_unique(array_merge(array_keys($raw), array_keys($summary))) as $name) {
            $r = $raw[$name] ?? [];
            $s = $summary[$name] ?? [];
            sort($r);
            sort($s);
            $missing = count(array_diff($r, $s));
            $rows[] = [
                'label' => Catalogue::EVENTS[$name]['label'] ?? $name,
                'raw_from' => $r[0] ?? null, 'raw_to' => $r === [] ? null : $r[count($r) - 1], 'raw_days' => count($r),
                'summary_from' => $s[0] ?? null, 'summary_to' => $s === [] ? null : $s[count($s) - 1], 'summary_days' => count($s),
                'missing' => $missing,
                // Detail alone is complete while it is kept; a summary makes the history last. Missing summary days are lost at pruning.
                'status' => $r === [] && $s === [] ? 'Unavailable' : ($missing > 0 ? 'Partial' : ($s === [] ? 'Detail only' : 'Complete')),
            ];
        }

        usort($rows, fn (array $a, array $b): int => strcmp((string) $a['label'], (string) $b['label']));

        return $rows;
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
