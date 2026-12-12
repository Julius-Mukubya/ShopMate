<?php

namespace App\Console\Commands;

use App\Services\CashReminderService;
use Illuminate\Console\Command;

class RemindCashCollection extends Command
{
    protected $signature = 'shopmate:remind-cash-collection';

    protected $description = 'Remind shops, in the app, to record the cash for cash on delivery orders they have delivered.';

    public function handle(CashReminderService $reminders): int
    {
        $this->info('Reminded about '.$reminders->run().' order(s).');

        return self::SUCCESS;
    }
}
