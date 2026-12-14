<?php

namespace App\Analytics\Reports;

use App\Analytics\InsightEngine;
use App\Analytics\Settings;
use Illuminate\Support\Facades\DB;

/** Strategic insights: plain statements the rules found, each with the figures behind it. */
class InsightsReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'insights', 'label' => 'Strategic Insights', 'description' => 'What the figures suggest is worth attention. Each statement shows its evidence and can be acknowledged or dismissed.',
            'filters' => [], 'views' => ['new' => 'To review', 'acknowledged' => 'Acknowledged', 'dismissed' => 'Dismissed', 'rules' => 'How insights are found'], 'basis' => false, 'granularity' => false,
        ];
    }

    protected function build(): array
    {
        $view = $this->view();

        if ($view === 'rules') {
            $min = Settings::int('insight_min_sample');

            return ['tiles' => [], 'blocks' => [
                $this->note("Insights use fixed rules, not guesses. A rule says nothing unless it has at least {$min} observations (or the smaller minimum noted) behind it. Change the thresholds in Settings and data health.", 'info', 'Transparent rules'),
                $this->table('Rules', [$this->col('label', 'Insight'), $this->col('rule', 'Rule')], InsightEngine::RULES, 'Thresholds come from your settings.'),
            ]];
        }

        $rows = DB::table('analytics_insights')->where('status', $view)->orderByDesc('generated_at')->orderByDesc('id')->limit(200)->get()->map(fn ($r): array => [
            'id' => (int) $r->id, 'type' => $r->type, 'tone' => $r->tone, 'title' => $r->title, 'body' => $r->body, 'module' => $r->module, 'subject' => $r->subject,
            'period' => $r->period_from.' to '.$r->period_to, 'compare' => $r->compare_from !== null ? $r->compare_from.' to '.$r->compare_to : null, 'limits' => InsightEngine::LIMITS[$r->type] ?? null, 'figures' => json_decode((string) $r->figures, true), 'sample' => (int) $r->sample, 'action' => $r->action, 'status' => $r->status, 'generated_at' => $r->generated_at,
        ])->all();

        $counts = DB::table('analytics_insights')->selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status');
        $last = DB::table('analytics_runs')->where('kind', 'insights')->where('status', 'done')->max('finished_at');

        return ['tiles' => [
            $this->tile('To review', (int) ($counts['new'] ?? 0), 'count'),
            $this->tile('Acknowledged', (int) ($counts['acknowledged'] ?? 0), 'count'),
            $this->tile('Dismissed', (int) ($counts['dismissed'] ?? 0), 'count'),
        ], 'blocks' => [
            ['type' => 'insights', 'title' => 'Insights', 'rows' => $rows, 'lastRun' => $last, 'canGenerate' => true,
                'empty' => 'Nothing to review. Insights appear when a rule finds enough evidence. Choose “Look for insights” to check the selected period now.'],
        ]];
    }
}
