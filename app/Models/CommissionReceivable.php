<?php

namespace App\Models;

use App\Exceptions\ProtectedRecordException;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Commission a supplier owes on a cash order they were paid for.
 *
 * @property int $id
 * @property int $order_id
 * @property int $supplier_id
 * @property string $amount
 * @property string $paid_amount
 * @property string $waived_amount
 * @property string $status
 * @property Carbon|CarbonImmutable $due_at
 * @property Carbon|CarbonImmutable|null $reminded_at
 * @property Carbon|CarbonImmutable|null $created_at
 */
#[Fillable(['order_id', 'supplier_id', 'amount', 'paid_amount', 'waived_amount', 'status', 'due_at', 'settled_at', 'reminded_at'])]
class CommissionReceivable extends Model
{
    public const OPEN = ['due', 'part_paid'];

    protected static function booted(): void
    {
        static::deleting(function (): void {
            throw new ProtectedRecordException('Commission records are financial records and are never deleted.');
        });
    }

    protected function casts(): array
    {
        return ['amount' => 'decimal:2', 'paid_amount' => 'decimal:2', 'waived_amount' => 'decimal:2', 'due_at' => 'datetime', 'settled_at' => 'datetime', 'reminded_at' => 'datetime'];
    }

    public function outstanding(): float
    {
        return round(max(0.0, (float) $this->amount - (float) $this->paid_amount - (float) $this->waived_amount), 2);
    }

    public function isOverdue(): bool
    {
        return in_array($this->status, self::OPEN, true) && $this->due_at->isPast();
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<User, $this> */
    public function supplier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'supplier_id');
    }
}
