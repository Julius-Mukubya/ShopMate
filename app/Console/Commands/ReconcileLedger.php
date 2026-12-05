<?php

namespace App\Console\Commands;

use App\Enums\PaymentStatus;
use App\Models\AdminAction;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Services\LedgerService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Records earnings for paid orders that have none. It only copies the split
 * already stored on each order, never recalculates it, and it reports first:
 * nothing is written unless --apply is given with a reason. Every order it
 * records is written to the admin activity log.
 */
class ReconcileLedger extends Command
{
    protected $signature = 'shopmate:reconcile-ledger
        {--apply : Write the entries. Without this the command only reports}
        {--reason= : Why this is being run. Required with --apply}
        {--confirm-production : Also required when APP_ENV is production, after a verified backup}
        {--limit=500 : The most orders to record in one run}';

    protected $description = 'Report, and with --apply record, earnings for paid orders that have no ledger entries.';

    public function handle(LedgerService $ledger): int
    {
        $apply = (bool) $this->option('apply');
        $reason = trim((string) $this->option('reason'));
        $limit = max(1, (int) $this->option('limit'));

        if ($apply && $reason === '') {
            $this->components->error('--apply needs --reason="why this is being run".');

            return self::FAILURE;
        }

        if ($apply && app()->isProduction() && ! $this->option('confirm-production')) {
            $this->components->error('This is production. Take and verify a backup, then add --confirm-production.');

            return self::FAILURE;
        }

        $missing = fn () => Order::query()->where('payment_status', PaymentStatus::Successful)
            ->whereNotExists(fn ($q) => $q->from('ledger_entries')->where('source_type', 'order')->whereColumn('source_id', 'orders.id'));

        $total = $missing()->count();
        $this->components->info("{$total} paid order(s) have no earnings entries.");

        $recorded = 0;
        $skipped = [];

        foreach ($missing()->orderBy('id')->limit($limit)->get() as $order) {
            // The stored split must add up to what was paid; otherwise finance decides.
            $sum = (float) $order->seller_net_amount + (float) $order->broker_earning_amount + (float) $order->platform_fee_amount;

            if (abs($sum - (float) $order->gross_amount) > 0.01) {
                $skipped[] = $order->order_number;

                continue;
            }

            $this->line(sprintf('%s  supplier %s  broker %s  platform %s  %s', $order->order_number, $order->seller_net_amount, $order->broker_earning_amount, $order->platform_fee_amount, $order->currency));

            if (! $apply) {
                continue;
            }

            DB::transaction(function () use ($ledger, $order, $reason): void {
                $ledger->recordSale($order);

                AdminAction::record(null, 'ledger_reconciled', null, [
                    'order' => $order->order_number,
                    'entries' => LedgerEntry::query()->where('source_type', 'order')->where('source_id', $order->id)->count(),
                    'supplier' => $order->seller_net_amount,
                    'broker' => $order->broker_earning_amount,
                    'platform' => $order->platform_fee_amount,
                    'via' => 'shopmate:reconcile-ledger',
                ], $order, $reason);
            });
            $recorded++;
        }

        if ($skipped !== []) {
            $this->components->warn('Left for finance, because the stored split does not add up to the amount paid: '.implode(', ', $skipped).'.');
        }

        $this->components->info($apply ? "{$recorded} order(s) recorded." : 'Report only. Nothing was written. Add --apply --reason="..." to record them.');

        return self::SUCCESS;
    }
}
