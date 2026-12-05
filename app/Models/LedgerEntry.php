<?php

namespace App\Models;

use App\Exceptions\ProtectedRecordException;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One signed amount owed to or by an account. Never edited; corrected by a reversing entry.
 *
 * @property int $id
 * @property string $account_type
 * @property int|null $user_id
 * @property int|null $order_id
 * @property string $source_type
 * @property int|null $source_id
 * @property string $entry_type
 * @property string $amount
 * @property string $currency
 * @property CarbonInterface|null $available_at
 * @property int|null $reverses_id
 * @property string|null $memo
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['account_type', 'user_id', 'order_id', 'source_type', 'source_id', 'entry_type', 'amount', 'currency', 'available_at', 'reverses_id', 'memo'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class LedgerEntry extends Model
{
    use ProtectsHistory;

    public const UPDATED_AT = null;

    protected static function booted(): void
    {
        // Entries never change. The one exception: the date an amount
        // becomes available may be set once, when its settlement is released.
        static::updating(function (LedgerEntry $entry): void {
            $dirty = array_keys($entry->getDirty());

            if ($dirty !== ['available_at'] || $entry->getOriginal('available_at') !== null) {
                throw new ProtectedRecordException('Ledger entries can’t be changed. Record a reversing entry instead.');
            }
        });
    }

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'available_at' => 'datetime',
        ];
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
