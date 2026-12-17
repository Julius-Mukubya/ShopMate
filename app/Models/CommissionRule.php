<?php

namespace App\Models;

use App\Exceptions\ProtectedRecordException;
use App\Models\Concerns\HasReference;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One commission term. Its terms are never edited: a change ends this rule and
 * creates another, so every order can be traced to the exact terms it was sold on.
 *
 * @property int $id
 * @property string|null $reference
 * @property string $name
 * @property string $action
 * @property string|null $percent
 * @property string|null $fixed_amount
 * @property string|null $min_amount
 * @property string|null $max_amount
 * @property string|null $district
 * @property string|null $category
 * @property int|null $product_id
 * @property int|null $supplier_id
 * @property int|null $broker_id
 * @property string|null $payment_method
 * @property int $specificity
 * @property Carbon|CarbonImmutable $starts_at
 * @property Carbon|CarbonImmutable|null $ends_at
 * @property string $status
 * @property string $reason
 * @property int $created_by
 * @property string|null $ended_reason
 */
#[Fillable(['name', 'action', 'percent', 'fixed_amount', 'min_amount', 'max_amount', 'district', 'category', 'product_id', 'supplier_id', 'broker_id', 'payment_method', 'specificity', 'starts_at', 'ends_at', 'status', 'reason', 'created_by', 'ended_by', 'ended_at', 'ended_reason'])]
class CommissionRule extends Model
{
    use HasReference;

    /** Only ending a rule may change it. */
    private const CHANGEABLE = ['status', 'ended_by', 'ended_at', 'ended_reason', 'updated_at'];

    protected static function booted(): void
    {
        static::updating(function (CommissionRule $rule): void {
            if (array_diff(array_keys($rule->getDirty()), self::CHANGEABLE) !== []) {
                throw new ProtectedRecordException('A commission rule’s terms can’t be changed. End it and add a new one.');
            }
        });

        static::deleting(function (): void {
            throw new ProtectedRecordException('Commission rules are kept. End the rule instead.');
        });
    }

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'ended_at' => 'datetime', 'specificity' => 'integer'];
    }

    public function referenceType(): string
    {
        return 'commission_rule';
    }

    /** ended, expired, scheduled or active. */
    public function state(): string
    {
        return match (true) {
            $this->status === 'ended' => 'ended',
            $this->ends_at !== null && $this->ends_at->isPast() => 'expired',
            $this->starts_at->isFuture() => 'scheduled',
            default => 'active',
        };
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
