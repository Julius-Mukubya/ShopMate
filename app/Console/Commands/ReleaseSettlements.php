<?php

namespace App\Console\Commands;

use App\Services\SettlementService;
use Illuminate\Console\Command;

/** Releases the earnings of delivered orders once their waiting period has passed. No staff step is needed. */
class ReleaseSettlements extends Command
{
    protected $signature = 'shopmate:release-settlements';

    protected $description = 'Release the earnings of delivered orders whose waiting period has passed';

    public function handle(SettlementService $settlements): int
    {
        $this->info('Released '.$settlements->releaseDue().' settlement(s).');

        return self::SUCCESS;
    }
}
