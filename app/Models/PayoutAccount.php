<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Where a supplier or broker wants payouts sent.
 *
 * @property int $id
 * @property int $user_id
 * @property string $method
 * @property string $account_name
 * @property string $account_number
 * @property string|null $provider
 * @property bool $is_default
 * @property CarbonInterface|null $verified_at
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['user_id', 'method', 'account_name', 'account_number', 'provider', 'is_default', 'verified_at'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class PayoutAccount extends Model
{
    use ProtectsHistory;

    protected function casts(): array
    {
        return [
            'is_default' => 'boolean',
            'verified_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
