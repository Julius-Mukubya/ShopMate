<?php

namespace App\Models;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Exceptions\ProtectedRecordException;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\HasReference;
use App\Models\Concerns\ProtectsHistory;
use App\Observers\OrderObserver;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $order_number
 * @property string $tx_ref
 * @property string|null $idempotency_key
 * @property int $buyer_id
 * @property int $seller_id
 * @property int|null $broker_id
 * @property int $product_id
 * @property int|null $broker_listing_id
 * @property int $quantity
 * @property string $unit_price
 * @property string $gross_amount
 * @property string $discount_amount
 * @property string $platform_fee_amount
 * @property string $broker_earning_amount
 * @property string $seller_net_amount
 * @property string $currency
 * @property OrderStatus $status
 * @property PaymentStatus $payment_status
 * @property string|null $flw_transaction_id
 * @property string|null $payment_link
 * @property int|null $cart_item_id
 * @property int|null $payment_group_id
 * @property string $payment_method
 * @property Carbon|CarbonImmutable|null $cash_collected_at
 * @property int|null $cash_collected_by
 * @property string|null $stock_return_status
 * @property Carbon|CarbonImmutable|null $stock_restored_at
 * @property int|null $stock_restored_by
 * @property int $cash_reminder_count
 * @property Carbon|CarbonImmutable|null $cash_reminded_at
 * @property int|null $product_variant_id
 * @property string|null $product_name
 * @property string|null $variant_label
 * @property string|null $shipping_address
 * @property string|null $shipping_city
 * @property string|null $shipping_phone
 * @property int $snapshot_version
 * @property string|null $base_unit_price
 * @property string|null $broker_markup_percent
 * @property string|null $broker_earning_model
 * @property string|null $broker_commission_percent
 * @property string|null $platform_fee_percent
 * @property int|null $commission_rule_id
 * @property string|null $commission_standard_amount
 * @property string|null $shop_name
 * @property string|null $buyer_name
 * @property string|null $broker_name
 * @property array<string, mixed>|null $snapshot
 * @property Carbon|CarbonImmutable|null $paid_at
 * @property Carbon|CarbonImmutable|null $created_at
 * @property Carbon|CarbonImmutable|null $updated_at
 */
#[Fillable([
    'order_number',
    'idempotency_key',
    'tx_ref',
    'buyer_id',
    'seller_id',
    'broker_id',
    'product_id',
    'broker_listing_id',
    'quantity',
    'unit_price',
    'gross_amount',
    'discount_amount',
    'platform_fee_amount',
    'broker_earning_amount',
    'seller_net_amount',
    'currency',
    'shipping_address',
    'shipping_city',
    'shipping_phone',
    'status',
    'payment_status',
    'flw_transaction_id',
    'paid_at',
    'payment_link',
    'cart_item_id',
    'payment_group_id',
    'payment_method',
    'cash_collected_at',
    'cash_collected_by',
    'stock_return_status',
    'stock_restored_at',
    'stock_restored_by',
    'cash_reminder_count',
    'cash_reminded_at',
    'product_variant_id',
    'product_name',
    'variant_label',
    'snapshot_version',
    'base_unit_price',
    'broker_markup_percent',
    'broker_earning_model',
    'broker_commission_percent',
    'platform_fee_percent',
    'commission_rule_id',
    'commission_standard_amount',
    'shop_name',
    'buyer_name',
    'broker_name',
    'snapshot',
])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
#[ObservedBy([OrderObserver::class])]
class Order extends Model
{
    use HasReference, ProtectsHistory;

    public function referenceType(): string
    {
        return 'order';
    }

    public function referenceColumn(): string
    {
        return 'order_number';
    }

    /**
     * What was sold, to whom, by whom and for how much. Fixed once the order
     * exists; corrections are refunds or ledger entries, never edits.
     */
    public const SALE_RECORD = [
        'buyer_id', 'seller_id', 'broker_id', 'product_id', 'quantity', 'product_name', 'variant_label',
        'unit_price', 'gross_amount', 'discount_amount', 'platform_fee_amount', 'broker_earning_amount', 'seller_net_amount',
        'currency', 'base_unit_price', 'broker_markup_percent', 'broker_earning_model', 'broker_commission_percent', 'platform_fee_percent', 'commission_rule_id', 'commission_standard_amount',
        'shop_name', 'broker_name', 'snapshot', 'snapshot_version', 'order_number', 'tx_ref',
    ];

    /** What the customer pays for this order: the full price less any promo code, which Aire carries. */
    public function payableAmount(): string
    {
        return number_format(max(0.0, (float) $this->gross_amount - (float) $this->discount_amount), 2, '.', '');
    }

    /** The shop the customer bought from, as they saw it. */
    public function traderName(): string
    {
        return (string) ($this->broker_name ?? $this->shop_name ?? $this->seller->name);
    }

    /** The business that packs and delivers the order: always the supplier. */
    public function fulfilmentName(): string
    {
        return (string) ($this->shop_name ?? $this->seller->name);
    }

    public const PAY_ONLINE = 'online';

    public const PAY_ON_DELIVERY = 'cod';

    public function isCashOnDelivery(): bool
    {
        return $this->payment_method === self::PAY_ON_DELIVERY;
    }

    /**
     * Whether the shop may pack and deliver it: a customer has paid, or the order is
     * cash on delivery and still live. Cash on delivery is confirmed when it is placed;
     * it is not marked paid until the cash has been collected and recorded.
     */
    public function canBeFulfilled(): bool
    {
        if ($this->payment_status === PaymentStatus::Successful) {
            return true;
        }

        return $this->isCashOnDelivery()
            && ! in_array($this->status, [OrderStatus::PendingPayment, OrderStatus::Cancelled], true);
    }

    /**
     * Online orders still waiting for a payment: the only orders an unpaid-payment
     * expiry may ever cancel. Cash on delivery orders are confirmed and never in it.
     *
     * @param  Builder<Order>  $query
     */
    public function scopeAwaitingOnlinePayment(Builder $query): void
    {
        $query->where('payment_method', self::PAY_ONLINE)
            ->where('status', OrderStatus::PendingPayment)
            ->where('payment_status', PaymentStatus::Pending);
    }

    /**
     * The sentence telling a customer whose order it is. Only a live order that is paid
     * (or cash on delivery) is described as confirmed; anything else gets none.
     */
    public function confirmationMessage(): ?string
    {
        if (! $this->canBeFulfilled()
            || in_array($this->status, [OrderStatus::PendingPayment, OrderStatus::Cancelled, OrderStatus::NeedsAttention], true)) {
            return null;
        }

        return "Your order has been confirmed. Thank you for shopping with {$this->traderName()}. Your delivery will be fulfilled by {$this->fulfilmentName()}.";
    }

    protected static function booted(): void
    {
        static::updating(function (Order $order): void {
            $changed = array_intersect(array_keys($order->getDirty()), self::SALE_RECORD);

            if ($changed !== []) {
                throw new ProtectedRecordException('An order’s sale record can’t be changed once it exists ('.implode(', ', $changed).'). Record a refund or adjustment instead.');
            }
        });
    }

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'unit_price' => 'decimal:2',
            'gross_amount' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'platform_fee_amount' => 'decimal:2',
            'broker_earning_amount' => 'decimal:2',
            'seller_net_amount' => 'decimal:2',
            'status' => OrderStatus::class,
            'payment_status' => PaymentStatus::class,
            'paid_at' => 'datetime',
            'cash_collected_at' => 'datetime',
            'stock_restored_at' => 'datetime',
            'cash_reminded_at' => 'datetime',
            'cash_reminder_count' => 'integer',
            'snapshot_version' => 'integer',
            'base_unit_price' => 'decimal:2',
            'broker_markup_percent' => 'decimal:2',
            'broker_commission_percent' => 'decimal:2',
            'platform_fee_percent' => 'decimal:2',
            'commission_rule_id' => 'integer',
            'commission_standard_amount' => 'decimal:2',
            'snapshot' => 'array',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    /** @return BelongsTo<User, $this> */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    /** @return BelongsTo<User, $this> */
    public function broker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'broker_id');
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** @return BelongsTo<BrokerListing, $this> */
    public function brokerListing(): BelongsTo
    {
        return $this->belongsTo(BrokerListing::class);
    }

    /** @return HasMany<OrderEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(OrderEvent::class)->orderBy('id');
    }

    /** @return HasOne<Delivery, $this> */
    public function delivery(): HasOne
    {
        return $this->hasOne(Delivery::class);
    }

    /** @return HasOne<Settlement, $this> */
    public function settlement(): HasOne
    {
        return $this->hasOne(Settlement::class);
    }

    /** @return HasMany<Refund, $this> */
    public function refunds(): HasMany
    {
        return $this->hasMany(Refund::class);
    }

    /** @return HasMany<Dispute, $this> */
    public function disputes(): HasMany
    {
        return $this->hasMany(Dispute::class);
    }

    /** @return HasMany<ReturnRequest, $this> */
    public function returnRequests(): HasMany
    {
        return $this->hasMany(ReturnRequest::class);
    }

    /** Whether the sale-time snapshot was recorded (orders from batch A on). */
    public function hasSnapshot(): bool
    {
        return $this->snapshot_version > 0;
    }
}
