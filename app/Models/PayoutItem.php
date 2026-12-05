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
 * One ledger entry paid by a payout.
 *
 * @property int $id
 * @property int $payout_id
 * @property int $ledger_entry_id
 * @property string $amount
 * @property CarbonInterface|null $created_at
 */
#[Fillable(['payout_id', 'ledger_entry_id', 'amount'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class PayoutItem extends Model
{
    use AppendOnly, ProtectsHistory;

    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
        ];
    }

    /** @return BelongsTo<Payout, $this> */
    public function payout(): BelongsTo
    {
        return $this->belongsTo(Payout::class);
    }

    /** @return BelongsTo<LedgerEntry, $this> */
    public function entry(): BelongsTo
    {
        return $this->belongsTo(LedgerEntry::class, 'ledger_entry_id');
    }
}
