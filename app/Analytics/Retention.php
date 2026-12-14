<?php

namespace App\Analytics;

use App\Location\LocationCapture;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Removes only analytics working data past its retention period. It never touches orders, payments, refunds, ledger,
 * settlements, order attribution or any business record. Raw events are only pruned for days already summarised.
 */
final class Retention
{
    private const BATCH = 5000;

    /** @return array<string, int> what was (or, in a dry run, would be) removed */
    public static function prune(bool $dry = true): array
    {
        $now = CarbonImmutable::now('UTC');
        // Contiguous coverage only: a gap in the summary stops pruning at the gap.
        $summarisedTo = Aggregator::summarisedThrough();
        $eventCut = $now->subDays(Settings::int('raw_event_days'));

        // Never drop raw events for a day that has not been summarised.
        if ($summarisedTo === null) {
            $eventCut = null;
        } else {
            $limit = CarbonImmutable::parse($summarisedTo, Sql::TZ)->startOfDay()->utc();
            $eventCut = $eventCut->lt($limit) ? $eventCut : $limit;
        }

        $sessionCut = $now->subDays(Settings::int('session_days'));
        $insightCut = $now->subDays(Settings::int('insight_days'));
        $exportCut = $now;

        $events = $eventCut === null ? DB::table('analytics_events')->whereRaw('1 = 0') : DB::table('analytics_events')->where('occurred_at', '<', $eventCut);
        $sessions = DB::table('analytics_sessions')->where('last_seen_at', '<', $sessionCut);
        $insights = DB::table('analytics_insights')->where('status', 'dismissed')->where('reviewed_at', '<', $insightCut);
        $exports = DB::table('analytics_exports')->whereNotNull('expires_at')->where('expires_at', '<', $exportCut);
        $runs = DB::table('analytics_runs')->where('started_at', '<', $now->subDays(365));

        $coords = DB::table('customer_locations')->whereNotNull('latitude')->where('captured_at', '<', $now->subDays(Settings::int('location_precise_days')))->count();
        $result = ['coordinates' => $coords, 'events' => (clone $events)->count(), 'sessions' => (clone $sessions)->count(), 'insights' => (clone $insights)->count(), 'exports' => (clone $exports)->count(), 'runs' => (clone $runs)->count()];

        $id = DB::table('analytics_runs')->insertGetId(['kind' => 'prune', 'status' => 'running', 'dry_run' => $dry, 'started_at' => $now]);

        if (! $dry) {
            LocationCapture::pruneCoordinates(Settings::int('location_precise_days'));

            foreach ($exports->get(['id', 'path']) as $e) {
                if ($e->path !== null) {
                    Storage::disk('local')->delete($e->path);
                }
            }

            // Removed in small batches so a large backlog never holds one long lock or a huge transaction.
            foreach ([['analytics_events', $events], ['analytics_sessions', $sessions], ['analytics_insights', $insights], ['analytics_exports', $exports], ['analytics_runs', $runs]] as [$table, $query]) {
                do {
                    $ids = (clone $query)->orderBy('id')->limit(self::BATCH)->pluck('id');
                    DB::table($table)->whereIn('id', $ids->all())->delete();
                } while ($ids->count() === self::BATCH);
            }
        }

        DB::table('analytics_runs')->where('id', $id)->update(['status' => 'done', 'rows' => array_sum($result), 'note' => ($dry ? 'Would remove ' : 'Removed ').json_encode($result), 'finished_at' => now('UTC')]);

        return $result;
    }
}
