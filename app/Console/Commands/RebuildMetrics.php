<?php

namespace App\Console\Commands;

use App\Services\MetricsService;
use Illuminate\Console\Command;

class RebuildMetrics extends Command
{
    protected $signature = 'shopmate:rebuild-metrics {--days=30 : How many days back to rebuild}';

    protected $description = 'Rebuild the daily analytics figures from the source tables. Safe to run any time.';

    public function handle(MetricsService $metrics): int
    {
        $days = max(1, (int) $this->option('days'));
        $written = $metrics->rebuild(now()->subDays($days - 1), now());
        $this->components->info("{$written} figures written for the last {$days} day(s).");

        return self::SUCCESS;
    }
}
