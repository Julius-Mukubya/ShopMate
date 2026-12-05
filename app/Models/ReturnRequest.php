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
 * A customer's request to return an item.
 *
 * @property int $id
 * @property int $order_id
 * @property int $requested_by
 * @property int|null $decided_by
 * @property int $quantity
 * @property string $reason
 * @property string $status
 * @property string|null $decision_note
 * @property CarbonInterface|null $decided_at
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['order_id', 'requested_by', 'decided_by', 'quantity', 'reason', 'status', 'decision_note', 'decided_at'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class ReturnRequest extends Model
{
    use HasReference, ProtectsHistory;

    public function referenceType(): string
    {
        return 'return';
    }

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'decided_at' => 'datetime',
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
}
