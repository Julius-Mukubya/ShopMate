<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\AppendOnly;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One step in an order's history.
 *
 * @property int $id
 * @property int $order_id
 * @property int|null $actor_id
 * @property string $actor_type
 * @property string $type
 * @property string|null $from_status
 * @property string|null $to_status
 * @property string|null $from_payment_status
 * @property string|null $to_payment_status
 * @property string|null $note
 * @property array<string, mixed>|null $meta
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['order_id', 'actor_id', 'actor_type', 'type', 'from_status', 'to_status', 'from_payment_status', 'to_payment_status', 'note', 'meta'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class OrderEvent extends Model
{
    use AppendOnly, ProtectsHistory;

    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'meta' => 'array',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
