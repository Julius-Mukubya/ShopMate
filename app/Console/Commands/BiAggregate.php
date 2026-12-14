<?php

namespace App\Console\Commands;

use App\Analytics\Aggregator;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

class BiAggregate extends Command
{
    protected $signature = 'bi:aggregate {--from= : First day (Y-m-d, Kampala)} {--to= : Last day (Y-m-d)}';

    protected $description = 'Aire BI: rebuild the daily analytics summary (safe to run again; continues from the last finished day).';

    public function handle(): int
    {
        $from = $this->option('from') ? CarbonImmutable::parse((string) $this->option('from'), 'Africa/Kampala') : null;
        $to = $this->option('to') ? CarbonImmutable::parse((string) $this->option('to'), 'Africa/Kampala') : null;
        $rows = Aggregator::run($from, $to);
        $this->info("Daily summary rebuilt: {$rows} rows.");

        return self::SUCCESS;
    }
}
