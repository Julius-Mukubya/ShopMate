<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\LedgerEntry;
use App\Models\PaymentAttempt;
use App\Models\Payout;
use App\Models\Refund;
use App\Models\Settlement;
use App\Models\User;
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
        $earnings = LedgerEntry::query()->whereIn('account_type', ['supplier', 'broker']);

        return [
            ['label' => 'Received', 'value' => (float) PaymentAttempt::query()->where('status', 'successful')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Held in settlements', 'value' => (float) Settlement::query()->where('status', 'held')->sum('gross_amount'), 'kind' => 'money'],
            ['label' => 'Platform earnings', 'value' => (float) LedgerEntry::query()->where('account_type', 'platform')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Owed to sellers and brokers', 'value' => (float) (clone $earnings)->sum('amount') - (float) Payout::query()->where('status', 'paid')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Refunded', 'value' => (float) Refund::query()->where('status', 'completed')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Paid out', 'value' => (float) Payout::query()->where('status', 'paid')->sum('amount'), 'kind' => 'money'],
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
                'note' => $days === null ? 'The release period has not been set, so none can be released yet.' : "May be released {$days} days after delivery."],
            ['section' => 'payouts', 'label' => 'Payout requests', 'count' => Payout::query()->where('status', 'pending')->count(),
                'note' => MoneyPolicy::payoutsEnabled() ? '' : 'New payout requests are paused.'],
            ['section' => 'reconciliation', 'label' => 'Reconciliation problems', 'count' => array_sum(array_column(ReconciliationSection::checks(), 'count'))],
        ];
    }
}
