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
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * Something a user reported for moderators.
 *
 * @property int $id
 * @property string|null $reference
 * @property int|null $reporter_id
 * @property int|null $assigned_to
 * @property string|null $page_url
 * @property string $subject_type
 * @property int $subject_id
 * @property string $reason
 * @property string|null $details
 * @property string $status
 * @property int|null $resolved_by
 * @property CarbonInterface|null $resolved_at
 * @property string|null $resolution_note
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['reporter_id', 'subject_type', 'subject_id', 'reason', 'details', 'status', 'resolved_by', 'resolved_at', 'resolution_note', 'assigned_to', 'page_url'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class ContentReport extends Model
{
    use HasReference;
    use ProtectsHistory;

    public function referenceType(): string
    {
        return 'issue_report';
    }

    protected function casts(): array
    {
        return [
            'resolved_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    /** @return BelongsTo<User, $this> */
    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    /** @return HasMany<ContentReportEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(ContentReportEvent::class)->orderBy('id');
    }

    /** @return MorphMany<CaseAttachment, $this> */
    public function attachments(): MorphMany
    {
        return $this->morphMany(CaseAttachment::class, 'attachable', 'attachable_type', 'attachable_id');
    }

    /** A report about the platform itself (a broken page, a technical error) rather than about content. */
    public function isPlatform(): bool
    {
        return $this->subject_type === 'platform';
    }
}
