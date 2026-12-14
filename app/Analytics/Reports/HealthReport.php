<?php

namespace App\Analytics\Reports;

use App\Analytics\Aggregator;
use App\Analytics\Behaviour;
use App\Analytics\Catalogue;
use App\Analytics\Period;
use App\Analytics\Settings;
use App\Analytics\Sql;
use App\Models\AdminAction;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Settings and data health: is collection working, how complete is the data, and how it is kept. */
class HealthReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'health', 'label' => 'Analytics Settings and Data Health', 'description' => 'Whether collection is working, how complete the data is, what is kept and for how long.',
            'filters' => [], 'views' => ['health' => 'Data health', 'settings' => 'Settings', 'metrics' => 'Metric definitions', 'history' => 'Processing and settings history'], 'basis' => false, 'granularity' => false,
        ];
    }

    protected function build(): array
    {
        return match ($this->view()) {
            'settings' => $this->settings(),
            'metrics' => $this->metrics(),
            'history' => $this->history(),
            default => $this->health(),
        };
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function health(): array
    {
        $now = now('UTC');
        $events = (int) DB::table('analytics_events')->count();
        $last = DB::table('analytics_events')->max('occurred_at');
        $first = DB::table('analytics_events')->min('occurred_at');
        $day = (int) DB::table('analytics_events')->where('occurred_at', '>=', $now->subDay())->count();
        $internal = (int) DB::table('analytics_events')->where('is_internal', true)->count();
        $sessions = (int) DB::table('analytics_sessions')->count();
        $attributed = (int) DB::table('analytics_attributions')->count();
        $orders = (int) DB::table('orders')->count();
        $failed = Schema::hasTable('failed_jobs') ? (int) DB::table('failed_jobs')->where('payload', 'like', '%Analytics%')->count() : 0;
        $backlog = Schema::hasTable('jobs') ? (int) DB::table('jobs')->where('payload', 'like', '%Analytics%')->count() : 0;
        $lastRun = fn (string $kind) => DB::table('analytics_runs')->where('kind', $kind)->where('status', 'done')->where('dry_run', false)->max('finished_at');
        $lastAgg = $lastRun('aggregate');
        $stale = $lastAgg === null || now('UTC')->diffInHours($lastAgg, true) > 26;
        $tables = ['analytics_events', 'analytics_sessions', 'analytics_attributions', 'analytics_daily', 'analytics_insights', 'analytics_runs', 'analytics_exports'];
        $rows = collect($tables)->map(fn (string $t): array => ['label' => $t, 'n' => (int) DB::table($t)->count()])->all();
        $bytes = $events * 650 + $sessions * 300;
        $through = Aggregator::summarisedThrough();
        $pruned = Behaviour::prunedBefore();
        $unsummarised = $first !== null && ($through === null || $through < CarbonImmutable::parse($first, 'UTC')->setTimezone(Sql::TZ)->addDays(Settings::int('raw_event_days'))->toDateString());

        $coverageDays = 60;
        $coverage = Aggregator::coverage(Period::today()->subDays($coverageDays), Period::today()->subDay());
        $missing = array_merge(array_map(fn (string $d): array => ['label' => $d, 'state' => 'Events exist, no summary yet'], $coverage['raw_only']), $first !== null ? array_map(fn (string $d): array => ['label' => $d, 'state' => 'No events and no summary'], array_values(array_filter($coverage['empty'], fn (string $d): bool => $d >= CarbonImmutable::parse($first, 'UTC')->setTimezone(Sql::TZ)->toDateString()))) : []);
        usort($missing, fn (array $a, array $b): int => strcmp($b['label'], $a['label']));

        return ['tiles' => [
            $this->tile('Collection', Settings::enabled() ? 1 : 0, 'flag', null, ['note' => Settings::enabled() ? 'On' : 'Off']),
            $this->tile('Events recorded', $events, 'count'),
            $this->tile('Events in the last 24 hours', $day, 'count', null, ['tone' => $events > 0 && $day === 0 ? 'warn-up' : null]),
            $this->tile('Orders with attribution', $this->rate($attributed, $orders), 'percent', null, ['hint' => 'Orders placed before tracking began cannot be attributed.']),
            $this->tile('Staff and test events (excluded)', $internal, 'count'),
            $this->tile('Waiting analytics jobs', $backlog, 'count', null, ['note' => $failed.' failed']),
        ], 'blocks' => [
            ['type' => 'summary', 'title' => 'Status', 'items' => [
                ['label' => 'Collection', 'value' => Settings::enabled() ? 'On' : 'Off'],
                ['label' => 'First event', 'value' => $first ?? 'None yet'],
                ['label' => 'Latest event', 'value' => $last ?? 'None yet'],
                ['label' => 'Last aggregation', 'value' => $lastAgg ?? 'Not yet run', 'tone' => $stale ? 'warn' : 'good'],
                ['label' => 'Last insight run', 'value' => $lastRun('insights') ?? 'Not yet run'],
                ['label' => 'Last backfill', 'value' => $lastRun('backfill') ?? 'Not yet run'],
                ['label' => 'Last prune', 'value' => $lastRun('prune') ?? 'Not yet run'],
                ['label' => 'Summarised without gaps through', 'value' => $through ?? 'Nothing yet', 'tone' => $through === null && $events > 0 ? 'warn' : 'good'],
                ['label' => 'Raw events removed before', 'value' => $pruned ?? 'None removed'],
                ['label' => 'Estimated analytics storage', 'value' => number_format($bytes / 1048576, 1).' MB (estimate)'],
            ]],
            $this->note($stale ? 'Daily summaries have not been refreshed recently. Reports still read the underlying events, so figures are correct, but the scheduler may not be running. See the deployment notes.' : 'Daily summaries are up to date.', $stale ? 'warn' : 'good', 'Aggregation'),
            $this->note($pruned !== null ? 'Raw events before '.$pruned.' have been removed. Daily counts for those days are kept in the summary and still feed trends; visitor and search detail for them is not available, and monthly or yearly unique visitors are not computed from daily figures.' : ($unsummarised ? 'Raw events are kept for '.Settings::int('raw_event_days').' days. Pruning removes only days already summarised without a gap, so an incomplete summary delays pruning rather than losing history.' : 'Nothing has been pruned. Raw events are kept for '.Settings::int('raw_event_days').' days, and only days already summarised are ever removed.'), 'info', 'History and retention'),
            $this->table('Daily summary coverage, last '.$coverageDays.' days', [$this->col('label', 'Day'), $this->col('state', 'State')], $missing, count($missing) === 0 ? 'Every day since the first event has a summary.' : 'Days listed here are missing from the summary. A day with events is rebuilt by the next aggregation run; a day with none had no traffic, or collection was off.'),
            $this->table('Coverage by metric', [
                $this->col('label', 'Metric'), $this->col('status', 'Status'),
                $this->col('raw_from', 'Detail from'), $this->col('raw_to', 'Detail to'), $this->col('raw_days', 'Detail days', 'count'),
                $this->col('summary_from', 'Summary from'), $this->col('summary_to', 'Summary to'), $this->col('summary_days', 'Summary days', 'count'),
                $this->col('missing', 'Days missing a summary', 'count'),
            ], Aggregator::metricCoverage(), 'Detail is the raw events, kept for '.Settings::int('raw_event_days').' days. Summary is the daily count kept after that. Complete: every day with detail also has a summary. Partial: some days have detail but no summary yet, so pruning would lose them. Detail only: nothing summarised yet. Daily summaries hold counts, not people, so unique visitors, conversion rates and funnels cannot be rebuilt for days that have only a summary. Days with no events are not listed.'),
            $this->table('Stored rows', [$this->col('label', 'Table'), $this->col('n', 'Rows', 'count')], $rows),
            $this->note('Orders, payments, refunds and settlements are never stored here and are never changed or removed by analytics retention. Order attribution can be rebuilt for older orders from the order records with the backfill command; behaviour before tracking began cannot be reconstructed.', 'info', 'What is and is not covered'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function settings(): array
    {
        $fields = [];

        foreach (Settings::FIELDS as $key => $f) {
            $fields[] = ['key' => $key] + $f + ['value' => Settings::get($key)];
        }

        return ['tiles' => [], 'blocks' => [
            ['type' => 'settings', 'title' => 'Analytics settings', 'fields' => $fields, 'seasons' => Settings::get('seasons'), 'groups' => collect(Catalogue::GROUPS)->map(fn (array $g, string $key): array => ['key' => $key, 'label' => $g['label'], 'help' => $g['help'], 'toggle' => $g['toggle'], 'enabled' => ! in_array($key, (array) Settings::get('disabled_groups'), true)])->values()->all(), 'note' => 'Changes apply to new data and to future reports. Each change is recorded with your reason in the activity log. They never alter orders, money or marketplace behaviour.'],
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function metrics(): array
    {
        $rows = [];

        foreach (Catalogue::METRICS as $key => $m) {
            $rows[] = ['label' => $m['name'], 'meaning' => $m['meaning'], 'calculation' => $m['calculation'], 'source' => $m['source'], 'included' => $m['included'], 'excluded' => $m['excluded'], 'time_basis' => $m['time_basis'], 'limits' => $m['limits']];
        }

        $events = [];

        foreach (Catalogue::EVENTS as $name => $e) {
            $events[] = ['label' => $name, 'group' => $e['group'], 'what' => $e['label'], 'source' => $e['source'] === 'server' ? 'Recorded by the server' : 'Recorded by the browser', 'attributes' => implode(', ', $e['attrs'])];
        }

        return ['tiles' => [], 'blocks' => [
            $this->table('Metric definitions', [$this->col('label', 'Metric'), $this->col('meaning', 'Meaning'), $this->col('calculation', 'Calculation'), $this->col('source', 'Source'), $this->col('included', 'Included'), $this->col('excluded', 'Excluded'), $this->col('time_basis', 'Time basis'), $this->col('limits', 'Limits')], $rows, 'The single definition behind every figure in Aire BI.', 100),
            $this->table('Events recorded', [$this->col('label', 'Event'), $this->col('group', 'Group'), $this->col('what', 'Meaning'), $this->col('source', 'Recorded by'), $this->col('attributes', 'Details kept')], $events, 'Only these details are ever kept. Anything else sent is discarded.', 100),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function history(): array
    {
        $runs = DB::table('analytics_runs')->orderByDesc('id')->limit(40)->get()->map(fn ($r): array => ['kind' => $r->kind, 'status' => $r->status, 'dry' => $r->dry_run ? 'Dry run' : '', 'range' => trim(($r->from_day ?? '').' '.($r->to_day ? '– '.$r->to_day : '')), 'rows' => (int) $r->rows, 'note' => $r->note ?? '', 'at' => $r->finished_at ?? $r->started_at])->all();
        $changes = AdminAction::query()->with('actor')->where('action', 'analytics_settings_changed')->latest('id')->limit(30)->get()->map(fn ($a): array => ['at' => (string) $a->created_at, 'who' => $a->actor->name ?? '—', 'reason' => (string) ($a->reason ?? ''), 'details' => json_encode($a->details)])->all();

        return ['tiles' => [], 'blocks' => [
            $this->table('Processing history', [$this->col('at', 'When'), $this->col('kind', 'Job'), $this->col('status', 'Status'), $this->col('dry', 'Mode'), $this->col('range', 'Days'), $this->col('rows', 'Rows', 'count'), $this->col('note', 'Note')], $runs, '', 40, 'at'),
            $this->table('Settings changes', [$this->col('at', 'When'), $this->col('who', 'By'), $this->col('reason', 'Reason'), $this->col('details', 'Change')], $changes, '', 30, 'at'),
        ]];
    }
}
