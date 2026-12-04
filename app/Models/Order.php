<?php

namespace App\Models;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $order_number
 * @property string $tx_ref
 * @property int $buyer_id
 * @property int $seller_id
 * @property int|null $broker_id
 * @property int $product_id
 * @property int|null $broker_listing_id
 * @property int $quantity
 * @property string $unit_price
 * @property string $gross_amount
 * @property string $platform_fee_amount
 * @property string $broker_earning_amount
 * @property string $seller_net_amount
 * @property string $currency
 * @property OrderStatus $status
 * @property PaymentStatus $payment_status
 * @property string|null $flw_transaction_id
 * @property string|null $payment_link
 * @property int|null $cart_item_id
 * @property int|null $product_variant_id
 * @property string|null $product_name
 * @property string|null $variant_label
 * @property Carbon|CarbonImmutable|null $paid_at
 * @property Carbon|CarbonImmutable|null $created_at
 * @property Carbon|CarbonImmutable|null $updated_at
 */
#[Fillable([
    'order_number',
    'tx_ref',
    'buyer_id',
    'seller_id',
    'broker_id',
    'product_id',
    'broker_listing_id',
    'quantity',
    'unit_price',
    'gross_amount',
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
    'product_variant_id',
    'product_name',
    'variant_label',
])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class Order extends Model
{
    use ProtectsHistory;

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'unit_price' => 'decimal:2',
            'gross_amount' => 'decimal:2',
            'platform_fee_amount' => 'decimal:2',
            'broker_earning_amount' => 'decimal:2',
            'seller_net_amount' => 'decimal:2',
            'status' => OrderStatus::class,
            'payment_status' => PaymentStatus::class,
            'paid_at' => 'datetime',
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
}
