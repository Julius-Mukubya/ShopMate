<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\PaymentStatus;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\PaymentAttempt;
use App\Models\Payout;
use App\Models\Refund;
use App\Models\Settlement;
use App\Models\User;
use App\Services\LedgerService;
use App\Services\MetricsService;
use App\Support\MoneyPolicy;

/** Money at a glance, from the ledger, settlements, refunds and payouts. */
class FinanceOverviewSection extends QueueSection
{
    public function viewers(): array
    {
        return ['finance'];
    }

    public function title(): string
    {
        return 'Finance Overview';
    }

    public function description(): string
    {
        return 'Money received, held, released, refunded and paid out, from the ledger. No money moves from this page.';
    }

    public function summary(User $viewer): array
    {
        // Only money Aire has. Cash a shop collected on delivery is shown on its own lines below.
        $earnings = LedgerService::heldByAire(LedgerEntry::query()->whereIn('account_type', ['supplier', 'broker']));
        $cod = fn () => Order::query()->where('payment_method', Order::PAY_ON_DELIVERY);
        $codEntries = fn (string ...$accounts) => LedgerEntry::query()->whereIn('account_type', $accounts)
            ->whereIn('order_id', Order::query()->select('id')->where('payment_method', Order::PAY_ON_DELIVERY));

        return [
            ['label' => 'Received', 'value' => (float) PaymentAttempt::query()->where('status', 'successful')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Held in settlements', 'value' => (float) Settlement::query()->where('status', 'held')->whereHas('order', fn ($order) => $order->where('payment_method', '!=', Order::PAY_ON_DELIVERY))->sum('gross_amount'), 'kind' => 'money'],
            ['label' => 'Platform earnings', 'value' => (float) LedgerService::heldByAire(LedgerEntry::query()->where('account_type', 'platform'))->sum('amount'), 'kind' => 'money'],
            ['label' => 'Owed to sellers and brokers', 'value' => (float) (clone $earnings)->sum('amount') - (float) Payout::query()->where('status', 'paid')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Refunded', 'value' => (float) Refund::query()->where('status', 'completed')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Paid out', 'value' => (float) Payout::query()->where('status', 'paid')->sum('amount'), 'kind' => 'money'],
            // Not money Aire holds: the shops collected it. It is recorded here, and nothing is payable from it.
            ['label' => 'Cash collected by suppliers (not held by Aire)', 'value' => (float) $cod()->where('payment_status', PaymentStatus::Successful)->sum('gross_amount'), 'kind' => 'money'],
            ['label' => 'Commission to collect on cash orders (policy pending)', 'value' => (float) $codEntries('platform')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Cash order earnings on hold (policy pending)', 'value' => (float) $codEntries('supplier', 'broker')->sum('amount'), 'kind' => 'money'],
        ];
    }

    public function series(): array
    {
        $series = app(MetricsService::class)->series(30);

        return isset($series['paid_volume'])
            ? [['label' => MetricsService::METRICS['paid_volume'], 'kind' => 'money', 'points' => $series['paid_volume']]]
            : [];
    }

    protected function queues(User $viewer): array
    {
        $days = MoneyPolicy::releaseAfterDays();

        return [
            ['section' => 'refunds', 'label' => 'Refunds to decide', 'count' => Refund::query()->where('status', 'requested')->count()],
            ['section' => 'refunds', 'label' => 'Approved refunds to record', 'count' => Refund::query()->where('status', 'approved')->count()],
            ['section' => 'settlements', 'label' => 'Settlements held', 'count' => Settlement::query()->where('status', 'held')->count(),
                'note' => ($days === null ? 'The release period has not been set, so none can be released yet.' : "May be released {$days} days after delivery.").' Cash on delivery settlements stay held until the commission collection and broker payment policies are approved.'],
            ['section' => 'payouts', 'label' => 'Payout requests', 'count' => Payout::query()->where('status', 'pending')->count(),
                'note' => MoneyPolicy::payoutsEnabled() ? '' : 'New payout requests are paused.'],
            ['section' => 'reconciliation', 'label' => 'Reconciliation problems', 'count' => array_sum(array_column(ReconciliationSection::checks(), 'count'))],
        ];
    }
}
