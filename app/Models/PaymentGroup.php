<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One payment with the provider for a whole cart. Every product line in it is
 * still its own order, with its own seller, earnings, refunds and settlement.
 *
 * @property int $id
 * @property int $buyer_id
 * @property string $tx_ref
 * @property string|null $idempotency_key
 * @property string $fingerprint
 * @property string $amount
 * @property string $currency
 * @property string $method
 * @property string $status
 * @property string|null $payment_link
 * @property string|null $flw_transaction_id
 * @property CarbonInterface|null $paid_at
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['buyer_id', 'tx_ref', 'idempotency_key', 'fingerprint', 'amount', 'currency', 'method', 'status', 'payment_link', 'flw_transaction_id', 'paid_at'])]
class PaymentGroup extends Model
{
    public const PENDING = 'pending';

    public const SUCCESSFUL = 'successful';

    public const FAILED = 'failed';

    /** Placed with cash on delivery: confirmed, nothing to pay online. */
    public const CASH_ON_DELIVERY = 'cod';

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'paid_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    /** @return HasMany<Order, $this> */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }
}
