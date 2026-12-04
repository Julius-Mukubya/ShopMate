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
 * One step in a supplier-broker partnership's history.
 *
 * @property int $id
 * @property int $broker_application_id
 * @property int|null $actor_id
 * @property string $type
 * @property string|null $from_status
 * @property string|null $to_status
 * @property string|null $note
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['broker_application_id', 'actor_id', 'type', 'from_status', 'to_status', 'note'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class PartnershipEvent extends Model
{
    use AppendOnly, ProtectsHistory;

    public const UPDATED_AT = null;

    /** @return BelongsTo<BrokerApplication, $this> */
    public function partnership(): BelongsTo
    {
        return $this->belongsTo(BrokerApplication::class, 'broker_application_id');
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
