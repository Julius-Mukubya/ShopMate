<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\HasReference;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $user_id
 * @property string $amount
 * @property string $method
 * @property string $status
 * @property int|null $reviewed_by
 * @property Carbon|CarbonImmutable|null $reviewed_at
 * @property Carbon|CarbonImmutable|null $created_at
 */
#[Fillable(['user_id', 'amount', 'method', 'status', 'reviewed_by', 'reviewed_at', 'payout_account_id', 'reference', 'note', 'paid_at'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class Payout extends Model
{
    use HasReference, ProtectsHistory;

    public function referenceType(): string
    {
        return 'payout';
    }

    public function referenceColumn(): string
    {
        return 'payout_number';
    }

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'reviewed_at' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
