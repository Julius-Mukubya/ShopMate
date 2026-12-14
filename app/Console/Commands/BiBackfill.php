<?php

namespace App\Console\Commands;

use App\Analytics\Backfill;
use Illuminate\Console\Command;

class BiBackfill extends Command
{
    protected $signature = 'bi:backfill {--dry-run : Count what would be added without writing}';

    protected $description = 'Aire BI: give older orders an attribution record with an unknown source. Safe to run again; never invents visits.';

    public function handle(): int
    {
        $r = Backfill::run((bool) $this->option('dry-run'));
        $this->info($this->option('dry-run') ? "{$r['orders']} orders would be added." : "{$r['added']} of {$r['orders']} orders added.");

        return self::SUCCESS;
    }
}
