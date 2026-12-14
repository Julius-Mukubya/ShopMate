<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string|null $reference
 * @property int $user_id
 * @property int|null $order_id
 * @property string $subject
 * @property string $category
 * @property string $message
 * @property string $priority
 * @property string $status
 * @property int|null $assigned_to
 * @property Carbon|CarbonImmutable|null $first_response_at
 * @property Carbon|CarbonImmutable|null $due_at
 * @property Carbon|CarbonImmutable|null $last_activity_at
 * @property Carbon|CarbonImmutable|null $resolved_at
 * @property Carbon|CarbonImmutable|null $closed_at
 * @property Carbon|CarbonImmutable|null $created_at
 */
#[Fillable(['user_id', 'order_id', 'subject', 'category', 'message', 'priority', 'status', 'assigned_to', 'first_response_at', 'due_at', 'last_activity_at', 'resolved_at', 'closed_at'])]
class SupportCase extends Model
{
    use HasReference;

    protected function casts(): array
    {
        return [
            'first_response_at' => 'datetime',
            'due_at' => 'datetime',
            'last_activity_at' => 'datetime',
            'resolved_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    public function referenceType(): string
    {
        return 'support_case';
    }

    /** A ticket is finished once it is resolved or closed. */
    public function isFinished(): bool
    {
        return in_array($this->status, ['resolved', 'closed'], true);
    }

    /** Waiting for staff for longer than the promised time. */
    public function isOverdue(): bool
    {
        return ! $this->isFinished() && $this->due_at !== null && $this->due_at->isPast();
    }

    /** @return HasMany<SupportCaseReply, $this> */
    public function replies(): HasMany
    {
        return $this->hasMany(SupportCaseReply::class)->orderBy('id');
    }

    /** @return MorphMany<CaseAttachment, $this> */
    public function attachments(): MorphMany
    {
        return $this->morphMany(CaseAttachment::class, 'attachable', 'attachable_type', 'attachable_id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
