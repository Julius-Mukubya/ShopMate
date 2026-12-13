<?php

namespace App\Console\Commands;

use App\Services\RequestPurchaseService;
use App\Services\SourcingRequestService;
use Illuminate\Console\Command;

class ExpireRequests extends Command
{
    protected $signature = 'shopmate:expire-requests';

    protected $description = 'Record product requests that have passed their expiry date as expired';

    public function handle(SourcingRequestService $requests, RequestPurchaseService $purchases): int
    {
        // Requests are also treated as expired the moment they are read or offered on, so this only keeps stored data tidy.
        $this->info($requests->expireDue().' request(s) expired.');
        $this->info($purchases->releaseLapsed().' selection(s) released.');

        return self::SUCCESS;
    }
}
