<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One access change made by an administrator. Never edited or deleted.
 *
 * @property int $id
 * @property int|null $actor_id
 * @property int|null $target_user_id
 * @property string $action
 * @property array<string, mixed>|null $details
 * @property Carbon|null $created_at
 */
#[Fillable(['actor_id', 'target_user_id', 'action', 'details'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class AdminAction extends Model
{
    use ProtectsHistory;

    public const UPDATED_AT = null;

    /** Plain words for each action, for the activity list. */
    public const LABELS = [
        'selling_on' => 'Turned on selling',
        'selling_off' => 'Turned off selling',
        'broker_on' => 'Turned on broker access',
        'broker_off' => 'Turned off broker access',
        'role_changed' => 'Changed role',
        'suspended' => 'Suspended account',
        'unsuspended' => 'Lifted suspension',
    ];

    protected function casts(): array
    {
        return ['details' => 'array'];
    }

    /** @param  array<string, mixed>  $details */
    public static function record(?User $actor, string $action, User $target, array $details = []): self
    {
        return self::query()->create([
            'actor_id' => $actor?->id,
            'target_user_id' => $target->id,
            'action' => $action,
            'details' => $details === [] ? null : $details,
        ]);
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    /** @return BelongsTo<User, $this> */
    public function target(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_user_id');
    }
}
