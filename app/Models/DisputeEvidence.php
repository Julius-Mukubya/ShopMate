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
 * A statement or file added to a dispute.
 *
 * @property int $id
 * @property int $dispute_id
 * @property int|null $user_id
 * @property string|null $body
 * @property string|null $disk
 * @property string|null $path
 * @property string|null $original_name
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['dispute_id', 'user_id', 'body', 'disk', 'path', 'original_name'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class DisputeEvidence extends Model
{
    use AppendOnly, ProtectsHistory;

    public const UPDATED_AT = null;

    /** @return BelongsTo<Dispute, $this> */
    public function dispute(): BelongsTo
    {
        return $this->belongsTo(Dispute::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
