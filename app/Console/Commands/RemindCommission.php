<?php

namespace App\Console\Commands;

use App\Services\CommissionCollectionService;
use Illuminate\Console\Command;

class RemindCommission extends Command
{
    protected $signature = 'shopmate:remind-commission';

    protected $description = 'Remind suppliers about overdue commission on cash orders';

    public function handle(CommissionCollectionService $collection): int
    {
        $this->info("Reminded {$collection->remind()} supplier(s).");

        return self::SUCCESS;
    }
}
