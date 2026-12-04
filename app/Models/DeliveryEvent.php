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
 * One step in a delivery's history.
 *
 * @property int $id
 * @property int $delivery_id
 * @property int|null $actor_id
 * @property string|null $from_status
 * @property string $to_status
 * @property string|null $note
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['delivery_id', 'actor_id', 'from_status', 'to_status', 'note'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class DeliveryEvent extends Model
{
    use AppendOnly, ProtectsHistory;

    public const UPDATED_AT = null;

    /** @return BelongsTo<Delivery, $this> */
    public function delivery(): BelongsTo
    {
        return $this->belongsTo(Delivery::class);
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
