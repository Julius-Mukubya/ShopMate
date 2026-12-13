<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\Refund;
use App\Models\User;
use App\Services\CashCollectionService;
use App\Services\CodCancellationService;
use App\Services\RefundService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * Every order from payment to settlement: the sale as recorded, its
 * history, delivery, settlement, refunds and disputes.
 *
 * @extends Section<Order>
 */
class OrdersSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support', 'finance'];
    }

    public function title(): string
    {
        return 'Orders';
    }

    public function description(): string
    {
        return 'Every order from payment to settlement.';
    }

    public function empty(): string
    {
        return 'No orders match.';
    }

    protected function query(Request $request): Builder
    {
        return Order::query()->with(['buyer:id,name', 'seller:id,name'])->latest('id');
    }

    public function columns(): array
    {
        return [self::col('number', 'Order'), self::col('product', 'Product'), self::col('buyer', 'Customer'), self::col('shop', 'Shop'),
            self::col('total', 'Total', 'money'), self::col('payment', 'Payment', 'status'), self::col('status', 'Status', 'status'), self::col('placed', 'Placed', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'number' => $record->order_number,
            'product' => $record->product_name ?? '—',
            'buyer' => $record->buyer_name ?? $record->buyer->name,
            'shop' => $record->shop_name ?? $record->seller->name,
            'total' => (float) $record->gross_amount,
            'payment' => $record->payment_status->value,
            'status' => $record->status->value,
            'placed' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        $statuses = [];
        foreach (OrderStatus::cases() as $status) {
            $statuses[$status->value] = $status->label();
        }

        return [
            ['id' => 'status', 'label' => 'Status', 'options' => self::options($statuses)],
            ['id' => 'payment', 'label' => 'Payment', 'options' => self::options(['pending' => 'Pending', 'successful' => 'Paid', 'failed' => 'Failed'])],
        ];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where(fn ($q) => $q->where('order_number', 'like', "%{$term}%")->orWhere('product_name', 'like', "%{$term}%")
            ->orWhereHas('buyer', fn ($b) => $b->where('name', 'like', "%{$term}%")));
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }

        if (isset($chosen['payment'])) {
            $query->where('payment_status', $chosen['payment']);
        }
    }

    public function summary(User $viewer): array
    {
        /** @var array<string, int> $by One query for every status count. */
        $by = Order::query()->selectRaw('status, count(*) as total')->groupBy('status')
            ->pluck('total', 'status')->map(fn ($n): int => (int) $n)->all();
        $of = fn (OrderStatus ...$statuses): int => array_sum(array_map(fn (OrderStatus $s): int => $by[$s->value] ?? 0, $statuses));

        return [
            ['label' => 'Orders', 'value' => array_sum($by), 'kind' => 'count'],
            ['label' => 'Paid value', 'value' => (float) Order::query()->where('payment_status', PaymentStatus::Successful)->sum('gross_amount'), 'kind' => 'money'],
            ['label' => 'Awaiting payment', 'value' => $of(OrderStatus::PendingPayment), 'kind' => 'count'],
            ['label' => 'Being prepared', 'value' => $of(OrderStatus::Processing), 'kind' => 'count'],
            ['label' => 'Shipped', 'value' => $of(OrderStatus::Shipped), 'kind' => 'count'],
            ['label' => 'Delivered', 'value' => $of(OrderStatus::Delivered), 'kind' => 'count'],
            ['label' => 'Cancelled', 'value' => $of(OrderStatus::Cancelled), 'kind' => 'count'],
            ['label' => 'Need attention', 'value' => $of(OrderStatus::NeedsAttention, OrderStatus::Disputed), 'kind' => 'count', 'tone' => 'warn'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Order::query()->with(['buyer', 'seller', 'broker', 'events.actor', 'delivery', 'settlement', 'refunds', 'disputes'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $contact = $viewer->role !== UserRole::Finance;
        $facts = [
            ['Product', trim(($record->product_name ?? '—').' '.($record->variant_label ? '('.$record->variant_label.')' : '')), 'text'],
            ['Quantity', $record->quantity, 'count'],
            ['Customer', $record->buyer_name ?? $record->buyer->name, 'text'],
            ['Shop', $record->shop_name ?? $record->seller->name, 'text'],
            ['Broker', $record->broker_name ?? $record->broker->name ?? 'None', 'text'],
            ['Unit price paid', (float) $record->unit_price, 'money'],
            ['Total paid', (float) $record->gross_amount, 'money'],
            ['Platform charge', (float) $record->platform_fee_amount, 'money'],
            ['Broker markup earned', (float) $record->broker_earning_amount, 'money'],
            ['Supplier receives', (float) $record->seller_net_amount, 'money'],
        ];

        if ($record->hasSnapshot()) {
            $facts[] = ['Supplier price at sale', (float) $record->base_unit_price, 'money'];
            $facts[] = ['Platform charge rate at sale', $record->platform_fee_percent.'%', 'text'];
            $facts[] = ['Broker markup at sale', $record->broker_markup_percent === null ? 'None' : $record->broker_markup_percent.'%', 'text'];
        } else {
            $facts[] = ['Sale snapshot', 'Recorded before snapshots: only the amounts above were stored.', 'text'];
        }

        if ($contact) {
            $facts[] = ['Deliver to', trim(($record->shipping_address ?? '').', '.($record->shipping_city ?? ''), ', ') ?: '—', 'text'];
            $facts[] = ['Delivery phone', $record->shipping_phone ?? '—', 'text'];
        }

        $facts[] = ['Settlement', $record->settlement === null ? 'None yet' : ucfirst($record->settlement->status), 'text'];
        $facts[] = ['Delivery', $record->delivery === null ? 'Not started' : ucfirst($record->delivery->status), 'text'];

        return [
            'title' => 'Order '.$record->order_number,
            'subtitle' => 'Placed '.$record->created_at?->toDayDateTimeString(),
            'status' => $record->status->value,
            'facts' => $facts,
            'timeline' => $record->events->map(fn (OrderEvent $e): array => [
                'at' => self::isoDate($e->created_at),
                'text' => ucfirst(str_replace('_', ' ', $e->type)).(($e->meta['backfilled'] ?? false) ? ' (from stored dates)' : ''),
                'by' => $e->actor->name ?? ucfirst(str_replace('_', ' ', $e->actor_type)),
                'from' => $e->from_status ?? $e->from_payment_status,
                'to' => $e->to_status ?? $e->to_payment_status,
                'note' => $e->note,
            ])->values()->all(),
            'tables' => [[
                'title' => 'Refunds',
                'columns' => [self::col('amount', 'Amount', 'money'), self::col('reason', 'Reason'), self::col('status', 'Status', 'status')],
                'rows' => $record->refunds->map(fn (Refund $r): array => ['id' => (string) $r->id, 'amount' => (float) $r->amount, 'reason' => $r->reason, 'status' => $r->status, 'section' => 'refunds'])->values()->all(),
            ]],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        $actions = [];

        if (self::isRole($viewer, 'finance') && app(CashCollectionService::class)->block($record) === null) {
            $actions[] = self::action('record_cash', 'Record cash collected', true, [], false,
                'Records that the full amount was collected in cash on delivery. It does not move any money.');
        }

        $cancellations = app(CodCancellationService::class);

        if ($cancellations->cancelBlock($record) === null) {
            $actions[] = self::action('cancel_cod', 'Cancel cash on delivery order', true, [], true,
                'Cancels an unpaid cash order. Its stock goes back now, or once the dispatched parcel is confirmed back.');
        }

        if ($cancellations->mayConfirmReturn($viewer, $record) && $cancellations->returnBlock($record) === null) {
            $actions[] = self::action('confirm_return', 'Confirm returned parcel', true, [], false,
                'Records that the cancelled parcel is physically back, and puts its stock back once.');
        }

        if (! self::isRole($viewer, 'support', 'finance') || $record->payment_status !== PaymentStatus::Successful) {
            return $actions;
        }

        $actions[] = self::action('request_refund', 'Request a refund', true, [self::field('amount', 'Amount', 'number')], false,
            'Finance decides the refund and returns the money with the provider. Nothing is sent from here.');

        return $actions;
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        if ($action === 'record_cash') {
            abort_unless(self::isRole($actor, 'finance'), 403);
            app(CashCollectionService::class)->record($record, $actor, self::reason($input));

            return 'Cash recorded as collected.';
        }

        if ($action === 'cancel_cod') {
            abort_unless(self::isRole($actor, 'operations', 'support', 'finance'), 403);
            app(CodCancellationService::class)->cancel($record, $actor, self::reason($input));

            return 'Order cancelled.';
        }

        if ($action === 'confirm_return') {
            abort_unless(self::isRole($actor, 'operations', 'finance'), 403);
            app(CodCancellationService::class)->confirmReturn($record, $actor, self::reason($input));

            return 'Returned parcel confirmed and stock put back.';
        }

        abort_unless(self::isRole($actor, 'support', 'finance'), 403);

        if ($action === 'request_refund') {
            app(RefundService::class)->request($record, $actor, self::input($input, 'amount', 20), self::reason($input));

            return 'Refund requested. Finance will decide it.';
        }

        return parent::act($record, $action, $input, $actor);
    }
}
