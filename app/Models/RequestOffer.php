<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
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
    'unit_price',
    'delivery_estimate',
    'notes',
    'status',
    'order_id',
    'active_slot',
    'withdrawn_at',
    'reconfirm_required_at',
])]
class RequestOffer extends Model
{
    protected function casts(): array
    {
        return [
            'unit_price' => 'decimal:2',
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
}
