<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\OrderEvent;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * What happened to orders across the marketplace, newest first.
 *
 * @extends Section<OrderEvent>
 */
class ActivitySection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support', 'finance'];
    }

    public function title(): string
    {
        return 'Activity Centre';
    }

    public function description(): string
    {
        return 'Every change to every order as it happens: payments, preparation, delivery, cancellations and disputes.';
    }

    public function empty(): string
    {
        return 'No order activity yet.';
    }

    protected function query(Request $request): Builder
    {
        return OrderEvent::query()->with(['order:id,order_number', 'actor:id,name'])->latest('id');
    }

    public function columns(): array
    {
        return [self::col('at', 'When', 'datetime'), self::col('order', 'Order'), self::col('what', 'What happened'),
            self::col('to', 'Now', 'status'), self::col('by', 'By')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'at' => self::isoDate($record->created_at),
            'order' => $record->order->order_number,
            'what' => ucfirst(str_replace('_', ' ', $record->type)),
            'to' => $record->to_status ?? $record->to_payment_status ?? '—',
            'by' => $record->actor->name ?? ucfirst(str_replace('_', ' ', $record->actor_type)),
            'link' => ['section' => 'orders', 'record' => (string) $record->order_id],
        ];
    }

    public function filters(): array
    {
        return [['id' => 'type', 'label' => 'What', 'options' => self::options([
            'created' => 'Placed', 'payment_confirmed' => 'Payment confirmed', 'payment_failed' => 'Payment failed', 'status_changed' => 'Status changed',
            'cancelled' => 'Cancelled', 'stock_shortfall' => 'Stock shortfall',
        ])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['type'])) {
            $query->where('type', $chosen['type']);
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->whereHas('order', fn ($o) => $o->where('order_number', 'like', "%{$term}%"));
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Changes today', 'value' => OrderEvent::query()->where('created_at', '>=', today())->count(), 'kind' => 'count'],
            ['label' => 'Payments confirmed today', 'value' => OrderEvent::query()->where('type', 'payment_confirmed')->where('created_at', '>=', today())->count(), 'kind' => 'count'],
            ['label' => 'Stock shortfalls in 7 days', 'value' => OrderEvent::query()->where('type', 'stock_shortfall')->where('created_at', '>=', now()->subDays(7))->count(), 'kind' => 'count', 'tone' => 'warn'],
        ];
    }
}
