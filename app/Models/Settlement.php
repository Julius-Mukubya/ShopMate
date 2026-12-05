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

/**
 * What one paid order owes each party, and whether it may be released.
 *
 * @property int $id
 * @property int $order_id
 * @property string $gross_amount
 * @property string $platform_fee_amount
 * @property string $broker_earning_amount
 * @property string $seller_net_amount
 * @property string $refunded_amount
 * @property string $currency
 * @property string $status
 * @property int|null $decided_by
 * @property CarbonInterface|null $decided_at
 * @property string|null $note
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['order_id', 'gross_amount', 'platform_fee_amount', 'broker_earning_amount', 'seller_net_amount', 'refunded_amount', 'currency', 'status', 'decided_by', 'decided_at', 'note'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class Settlement extends Model
{
    use HasReference, ProtectsHistory;

    public function referenceType(): string
    {
        return 'settlement';
    }

    protected function casts(): array
    {
        return [
            'gross_amount' => 'decimal:2',
            'platform_fee_amount' => 'decimal:2',
            'broker_earning_amount' => 'decimal:2',
            'seller_net_amount' => 'decimal:2',
            'refunded_amount' => 'decimal:2',
            'decided_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<User, $this> */
    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }
}
