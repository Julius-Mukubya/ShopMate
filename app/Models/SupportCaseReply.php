<?php

namespace App\Models;

use App\Models\Concerns\AppendOnly;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * A reply or internal note on a support case.
 *
 * @property int $id
 * @property int $support_case_id
 * @property int|null $user_id
 * @property string $body
 * @property bool $is_internal
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['support_case_id', 'user_id', 'body', 'is_internal'])]
class SupportCaseReply extends Model
{
    use AppendOnly;

    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'is_internal' => 'boolean',
        ];
    }

    /** @return MorphMany<CaseAttachment, $this> */
    public function attachments(): MorphMany
    {
        return $this->morphMany(CaseAttachment::class, 'attachable', 'attachable_type', 'attachable_id');
    }

    /** @return BelongsTo<SupportCase, $this> */
    public function supportCase(): BelongsTo
    {
        return $this->belongsTo(SupportCase::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
