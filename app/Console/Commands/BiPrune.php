<?php

namespace App\Console\Commands;

use App\Analytics\Retention;
use Illuminate\Console\Command;

class BiPrune extends Command
{
    protected $signature = 'bi:prune {--dry-run : Show what would be removed without removing it}';

    protected $description = 'Aire BI: remove analytics working data past its retention period. Never touches orders, payments or other business records.';

    public function handle(): int
    {
        $dry = (bool) $this->option('dry-run');

        foreach (Retention::prune($dry) as $what => $n) {
            $this->line(($dry ? 'Would remove ' : 'Removed ')."{$n} {$what}");
        }

        return self::SUCCESS;
    }
}
