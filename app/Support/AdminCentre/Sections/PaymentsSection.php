<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\PaymentAttempt;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * Every payment attempt the provider confirmed or refused, one row per
 * provider transaction. Read-only: money moves only at the provider.
 *
 * @extends Section<PaymentAttempt>
 */
class PaymentsSection extends Section
{
    public function viewers(): array
    {
        return ['finance', 'support'];
    }

    public function title(): string
    {
        return 'Transactions';
    }

    public function description(): string
    {
        return 'Payments as the provider reported them. Each provider transaction is recorded once.';
    }

    public function empty(): string
    {
        return 'No payments recorded yet. Payments appear when the provider confirms them.';
    }

    protected function query(Request $request): Builder
    {
        return PaymentAttempt::query()->with('order:id,order_number')->latest('id');
    }

    public function columns(): array
    {
        return [self::col('reference', 'Reference'), self::col('order', 'Order'), self::col('provider', 'Provider'),
            self::col('amount', 'Amount', 'money'), self::col('status', 'Status', 'status'), self::col('at', 'When', 'datetime')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'reference' => $record->provider_transaction_id ?? $record->tx_ref,
            'order' => $record->order->order_number,
            'provider' => ucfirst($record->provider),
            'amount' => (float) $record->amount,
            'status' => $record->status,
            'at' => self::isoDate($record->created_at),
            'link' => ['section' => 'orders', 'record' => (string) $record->order_id],
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['successful' => 'Successful', 'failed' => 'Failed', 'pending' => 'Pending'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where(fn ($q) => $q->where('tx_ref', 'like', "%{$term}%")->orWhere('provider_transaction_id', 'like', "%{$term}%"));
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Successful', 'value' => (float) PaymentAttempt::query()->where('status', 'successful')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Successful payments', 'value' => PaymentAttempt::query()->where('status', 'successful')->count(), 'kind' => 'count'],
            ['label' => 'Failed payments', 'value' => PaymentAttempt::query()->where('status', 'failed')->count(), 'kind' => 'count'],
        ];
    }
}
