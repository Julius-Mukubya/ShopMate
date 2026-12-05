<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\HasReference;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Money to be returned to a customer. Recording it moves no money.
 *
 * @property int $id
 * @property int $order_id
 * @property int|null $requested_by
 * @property int|null $decided_by
 * @property string $amount
 * @property string $currency
 * @property string $reason
 * @property string|null $cost_bearer
 * @property string $status
 * @property string|null $provider_reference
 * @property string|null $decision_note
 * @property CarbonInterface|null $decided_at
 * @property CarbonInterface|null $completed_at
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['order_id', 'requested_by', 'decided_by', 'amount', 'currency', 'reason', 'cost_bearer', 'status', 'provider_reference', 'decision_note', 'decided_at', 'completed_at'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class Refund extends Model
{
    use HasReference, ProtectsHistory;

    public function referenceType(): string
    {
        return 'refund';
    }

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'decided_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<User, $this> */
    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    /** @return BelongsTo<User, $this> */
    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }
}
