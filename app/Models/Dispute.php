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
 * A disagreement about an order, settled by staff.
 *
 * @property int $id
 * @property int $order_id
 * @property int $opened_by
 * @property int|null $assigned_to
 * @property int|null $decided_by
 * @property int|null $refund_id
 * @property string $reason
 * @property string $description
 * @property string $status
 * @property string|null $resolution
 * @property string|null $resolution_note
 * @property CarbonInterface|null $resolved_at
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['order_id', 'opened_by', 'assigned_to', 'decided_by', 'refund_id', 'reason', 'description', 'status', 'resolution', 'resolution_note', 'resolved_at'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class Dispute extends Model
{
    use HasReference, ProtectsHistory;

    public function referenceType(): string
    {
        return 'dispute';
    }

    protected function casts(): array
    {
        return [
            'resolved_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<User, $this> */
    public function opener(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by');
    }

    /** @return BelongsTo<Refund, $this> */
    public function refund(): BelongsTo
    {
        return $this->belongsTo(Refund::class);
    }
}
