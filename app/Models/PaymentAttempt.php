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
 * One payment attempt with the provider, as verified.
 *
 * @property int $id
 * @property int $order_id
 * @property int|null $payment_group_id
 * @property string $provider
 * @property string $tx_ref
 * @property string|null $provider_transaction_id
 * @property string $status
 * @property string|null $amount
 * @property string|null $currency
 * @property string|null $note
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['order_id', 'payment_group_id', 'provider', 'tx_ref', 'provider_transaction_id', 'status', 'amount', 'currency', 'note'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class PaymentAttempt extends Model
{
    use HasReference, ProtectsHistory;

    public function referenceType(): string
    {
        return 'payment';
    }

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
