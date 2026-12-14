<?php

namespace App\Console\Commands;

use App\Analytics\InsightEngine;
use App\Analytics\Period;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class BiInsights extends Command
{
    protected $signature = 'bi:insights {--period=last30 : Period key}';

    protected $description = 'Aire BI: look for insights in the chosen period (previous period as comparison).';

    public function handle(): int
    {
        $period = Period::from(['period' => (string) $this->option('period'), 'compare' => 'previous']);
        $id = DB::table('analytics_runs')->insertGetId(['kind' => 'insights', 'status' => 'running', 'from_day' => $period->from->toDateString(), 'to_day' => $period->to->toDateString(), 'started_at' => now('UTC')]);
        $r = InsightEngine::generate($period);
        DB::table('analytics_runs')->where('id', $id)->update(['status' => 'done', 'rows' => $r['found'], 'note' => $r['new'].' new', 'finished_at' => now('UTC')]);
        $this->info("{$r['found']} insights found, {$r['new']} new.");

        return self::SUCCESS;
    }
}
