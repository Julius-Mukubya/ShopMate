<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\Relation;

/**
 * A private file shared with a support ticket, a ticket reply or an issue report.
 * It is only ever served through an authorised route.
 *
 * @property int $id
 * @property string $attachable_type
 * @property int $attachable_id
 * @property string $path
 * @property string $original_name
 * @property string $mime
 * @property int $size
 */
#[Fillable(['attachable_type', 'attachable_id', 'user_id', 'path', 'original_name', 'mime', 'size'])]
class CaseAttachment extends Model
{
    public const UPDATED_AT = null;

    public function owner(): ?Model
    {
        $class = Relation::getMorphedModel($this->attachable_type) ?? $this->attachable_type;

        return is_subclass_of($class, Model::class) ? $class::query()->find($this->attachable_id) : null;
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
