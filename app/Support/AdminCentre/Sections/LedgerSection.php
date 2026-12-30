<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\LedgerEntry;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * The append-only record of who earned what. Entries are never edited;
 * corrections are new entries.
 *
 * @extends Section<LedgerEntry>
 */
class LedgerSection extends Section
{
    public function viewers(): array
    {
        return ['finance'];
    }

    public function title(): string
    {
        return 'Earnings Ledger';
    }

    public function description(): string
    {
        return 'Every share earned and refunded, never edited. Corrections are new entries.';
    }

    public function empty(): string
    {
        return 'No ledger entries yet. Entries are written when a payment is confirmed.';
    }

    protected function query(Request $request): Builder
    {
        return LedgerEntry::query()->with(['user:id,name', 'order:id,order_number'])->latest('id');
    }

    public function columns(): array
    {
        return [self::col('at', 'When', 'datetime'), self::col('account', 'Account'), self::col('who', 'Who'), self::col('order', 'Order'),
            self::col('type', 'Entry'), self::col('amount', 'Amount', 'money'), self::col('available', 'Available from', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'at' => self::isoDate($record->created_at),
            'account' => ucfirst($record->account_type),
            'who' => $record->user->name ?? 'Platform',
            'order' => $record->order->order_number ?? '—',
            'type' => ucfirst(str_replace('_', ' ', $record->entry_type)),
            'amount' => (float) $record->amount,
            'available' => self::isoDate($record->available_at),
        ];
    }

    public function find(string $id): ?Model
    {
        return LedgerEntry::query()->with(['user:id,name', 'order:id,order_number'])->find((int) $id);
    }

    /** @param  LedgerEntry  $record */
    public function detail(Model $record, User $viewer): array
    {
        $entry = $record;

        return [
            'title' => ucfirst(str_replace('_', ' ', $entry->entry_type)).' · '.($entry->order->order_number ?? 'no order'),
            'subtitle' => ucfirst($entry->account_type).' account · '.($entry->user->name ?? 'Platform'),
            'facts' => [
                ['Amount', (float) $entry->amount, 'money'],
                ['Recorded', self::isoDate($entry->created_at), 'datetime'],
                ['Available from', $entry->available_at === null ? 'Held' : self::isoDate($entry->available_at), $entry->available_at === null ? 'text' : 'datetime'],
                ['Source', ucfirst(str_replace('_', ' ', $entry->source_type)), 'text'],
                ['Reverses entry', $entry->reverses_id === null ? '—' : '#'.$entry->reverses_id, 'text'],
                ['Note', $entry->memo ?? '—', 'text'],
            ],
            'links' => $entry->order_id === null ? [] : [['label' => 'Open the order', 'section' => 'orders', 'record' => (string) $entry->order_id]],
        ];
    }

    public function filters(): array
    {
        return [
            ['id' => 'account', 'label' => 'Account', 'options' => self::options(['supplier' => 'Supplier', 'broker' => 'Broker', 'platform' => 'Platform'])],
            ['id' => 'released', 'label' => 'Released', 'options' => self::options(['yes' => 'Released', 'no' => 'Held'])],
        ];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['account'])) {
            $query->where('account_type', $chosen['account']);
        }

        match ($chosen['released'] ?? null) {
            'yes' => $query->whereNotNull('available_at'),
            'no' => $query->whereNull('available_at'),
            default => null,
        };
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where(fn ($q) => $q->whereHas('order', fn ($o) => $o->where('order_number', 'like', "%{$term}%"))
            ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$term}%")));
    }

    public function summary(User $viewer): array
    {
        $sum = fn (string $account): float => (float) LedgerEntry::query()->where('account_type', $account)->sum('amount');

        return [
            ['label' => 'Earned by suppliers', 'value' => $sum('supplier'), 'kind' => 'money'],
            ['label' => 'Earned by brokers', 'value' => $sum('broker'), 'kind' => 'money'],
            ['label' => 'Platform earnings', 'value' => $sum('platform'), 'kind' => 'money'],
            ['label' => 'Released for payout', 'value' => (float) LedgerEntry::query()->whereIn('account_type', ['supplier', 'broker'])->whereNotNull('available_at')->sum('amount'), 'kind' => 'money'],
        ];
    }
}
