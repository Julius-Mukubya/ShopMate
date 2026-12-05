<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Delivery;
use App\Models\DeliveryEvent;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<Delivery> */
class DeliveriesSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return 'Deliveries';
    }

    public function description(): string
    {
        return 'Deliveries arranged by suppliers, from dispatch to the customer.';
    }

    public function empty(): string
    {
        return 'No deliveries yet. A delivery starts when a supplier dispatches a paid order.';
    }

    protected function query(Request $request): Builder
    {
        return Delivery::query()->with('order:id,order_number,shop_name,seller_id')->latest('id');
    }

    public function columns(): array
    {
        return [self::col('order', 'Order'), self::col('shop', 'Shop'), self::col('city', 'City'), self::col('carrier', 'Carrier'),
            self::col('status', 'Status', 'status'), self::col('updated', 'Updated', 'datetime')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'order' => $record->order->order_number,
            'shop' => $record->order->shop_name ?? '—',
            'city' => $record->city ?? '—',
            'carrier' => $record->carrier ?? 'Supplier',
            'status' => $record->status,
            'updated' => self::isoDate($record->updated_at),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['pending' => 'Not dispatched', 'dispatched' => 'On the way', 'delivered' => 'Delivered', 'failed' => 'Failed'])]];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->whereHas('order', fn ($o) => $o->where('order_number', 'like', "%{$term}%"));
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'On the way', 'value' => Delivery::query()->where('status', 'dispatched')->count(), 'kind' => 'count'],
            ['label' => 'Failed', 'value' => Delivery::query()->where('status', 'failed')->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Delivered in 30 days', 'value' => Delivery::query()->where('status', 'delivered')->where('delivered_at', '>=', now()->subDays(30))->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Delivery::query()->with(['order', 'events.actor'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => 'Delivery for '.$record->order->order_number,
            'status' => $record->status,
            'facts' => [
                ['Carrier', $record->carrier ?? 'Supplier', 'text'],
                ['Tracking reference', $record->tracking_reference ?? '—', 'text'],
                ['City', $record->city ?? '—', 'text'],
                ['Dispatched', self::isoDate($record->dispatched_at), 'datetime'],
                ['Delivered', self::isoDate($record->delivered_at), 'datetime'],
                ['Proof note', $record->proof_note ?? '—', 'text'],
                ['Recorded from old orders', $record->backfilled ? 'Yes: only the address was known' : 'No', 'text'],
            ],
            'links' => [['label' => 'Open the order', 'section' => 'orders', 'record' => (string) $record->order_id]],
            'timeline' => $record->events->map(fn (DeliveryEvent $e): array => [
                'at' => self::isoDate($e->created_at), 'text' => 'Delivery updated', 'by' => $e->actor->name ?? 'System', 'from' => $e->from_status, 'to' => $e->to_status, 'note' => $e->note,
            ])->values()->all(),
        ];
    }
}
