<?php

namespace App\Models;

use App\Models\Concerns\HasReference;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $user_id
 * @property int|null $order_id
 * @property string $subject
 * @property string $message
 * @property string $priority
 * @property string $status
 * @property int|null $assigned_to
 * @property Carbon|CarbonImmutable|null $created_at
 */
#[Fillable(['user_id', 'order_id', 'subject', 'message', 'priority', 'status', 'assigned_to'])]
class SupportCase extends Model
{
    use HasReference;

    public function referenceType(): string
    {
        return 'support_case';
    }

    /** @return HasMany<SupportCaseReply, $this> */
    public function replies(): HasMany
    {
        return $this->hasMany(SupportCaseReply::class)->orderBy('id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
