<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $sourcing_request_id
 * @property int $user_id
 * @property string $offerer_type
 * @property string $unit_price
 * @property string $delivery_estimate
 * @property string|null $notes
 * @property string $status
 * @property int|null $order_id
 * @property string $kind
 * @property int|null $quantity
 * @property int|null $product_id
 * @property int|null $product_variant_id
 * @property int|null $broker_listing_id
 * @property string|null $name
 * @property string|null $description
 * @property array<int, array{label: string, value: string}>|null $specifications
 * @property int|null $sourcing_days
 * @property string $publication
 * @property int|null $supplier_id
 * @property string $supplier_status
 * @property Carbon|CarbonImmutable|null $supplier_confirmed_at
 * @property array<string, mixed>|null $supplier_terms
 * @property array<string, mixed>|null $snapshot
 * @property Carbon|CarbonImmutable|null $selected_at
 * @property Carbon|CarbonImmutable|null $selection_expires_at
 * @property int|null $selected_slot
 * @property Carbon|CarbonImmutable|null $availability_confirmed_at
 * @property string|null $ended_reason
 * @property int|null $active_slot
 * @property Carbon|CarbonImmutable|null $withdrawn_at
 * @property Carbon|CarbonImmutable|null $reconfirm_required_at
 * @property Carbon|CarbonImmutable|null $created_at
 * @property Carbon|CarbonImmutable|null $updated_at
 */
#[Fillable([
    'sourcing_request_id',
    'user_id',
    'offerer_type',
    'kind',
    'quantity',
    'product_id',
    'product_variant_id',
    'broker_listing_id',
    'name',
    'description',
    'specifications',
    'sourcing_days',
    'publication',
    'supplier_id',
    'supplier_status',
    'supplier_confirmed_at',
    'supplier_terms',
    'snapshot',
    'unit_price',
    'delivery_estimate',
    'notes',
    'status',
    'order_id',
    'active_slot',
    'selected_at',
    'selection_expires_at',
    'selected_slot',
    'availability_confirmed_at',
    'ended_reason',
    'withdrawn_at',
    'reconfirm_required_at',
])]
class RequestOffer extends Model
{
    protected function casts(): array
    {
        return [
            'unit_price' => 'decimal:2',
            'specifications' => 'array',
            'supplier_terms' => 'array',
            'snapshot' => 'array',
            'supplier_confirmed_at' => 'datetime',
            'selected_at' => 'datetime',
            'selection_expires_at' => 'datetime',
            'availability_confirmed_at' => 'datetime',
            'withdrawn_at' => 'datetime',
            'reconfirm_required_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<SourcingRequest, $this> */
    public function sourcingRequest(): BelongsTo
    {
        return $this->belongsTo(SourcingRequest::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function supplier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'supplier_id');
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** @return HasMany<RequestOfferImage, $this> */
    public function images(): HasMany
    {
        return $this->hasMany(RequestOfferImage::class)->orderBy('position')->orderBy('id');
    }
}
