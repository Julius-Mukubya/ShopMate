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
 * One moderation decision with its reason.
 *
 * @property int $id
 * @property int|null $actor_id
 * @property string $subject_type
 * @property int $subject_id
 * @property string $action
 * @property string $reason
 * @property int|null $content_report_id
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['actor_id', 'subject_type', 'subject_id', 'action', 'reason', 'content_report_id'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class ModerationAction extends Model
{
    use AppendOnly, ProtectsHistory;

    public const UPDATED_AT = null;

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
