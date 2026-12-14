<?php

namespace App\Models;

use App\Models\Concerns\AppendOnly;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One step in a report's history: created, a staff-only note, a status change, an assignment
 * or the resolution. Written once, never edited. The reporter sees every kind except `note`.
 */
#[Fillable(['content_report_id', 'user_id', 'kind', 'body'])]
class ContentReportEvent extends Model
{
    use AppendOnly;

    public const UPDATED_AT = null;

    /** @return BelongsTo<ContentReport, $this> */
    public function report(): BelongsTo
    {
        return $this->belongsTo(ContentReport::class, 'content_report_id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
