<?php

namespace App\Console\Commands;

use App\Support\Retention;
use Illuminate\Console\Command;

/**
 * Lists personal data that has passed its retention period. Deletes
 * nothing: removal waits until the periods are approved (D-21) and a
 * person confirms each case.
 */
class RetentionReport extends Command
{
    protected $signature = 'shopmate:retention-report';

    protected $description = 'List records past their retention period. Changes nothing.';

    public function handle(): int
    {
        $rows = [];

        foreach (Retention::CATEGORIES as $key => $label) {
            $months = Retention::months($key);
            $rows[] = [$label, $months === null ? 'not set' : "{$months} months", $months === null ? '-' : Retention::due($key)];
        }

        $this->table(['Records', 'Retention', 'Past retention'], $rows);
        $this->components->warn('Nothing was deleted. Periods that are "not set" keep everything.');

        return self::SUCCESS;
    }
}
