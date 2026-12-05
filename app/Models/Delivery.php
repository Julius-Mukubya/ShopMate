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
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * How one order reaches the customer. The address is copied from the order
 * when the delivery is created, so later address edits never change it.
 *
 * @property int $id
 * @property int $order_id
 * @property string $method
 * @property string|null $carrier
 * @property string|null $tracking_reference
 * @property string|null $recipient_phone
 * @property string|null $address
 * @property string|null $city
 * @property string $status
 * @property CarbonInterface|null $dispatched_at
 * @property CarbonInterface|null $delivered_at
 * @property string|null $proof_note
 * @property bool $backfilled
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['order_id', 'method', 'carrier', 'tracking_reference', 'recipient_phone', 'address', 'city', 'status', 'dispatched_at', 'delivered_at', 'proof_note', 'backfilled'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class Delivery extends Model
{
    use HasReference, ProtectsHistory;

    public function referenceType(): string
    {
        return 'delivery';
    }

    protected function casts(): array
    {
        return ['dispatched_at' => 'datetime', 'delivered_at' => 'datetime', 'backfilled' => 'boolean'];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return HasMany<DeliveryEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(DeliveryEvent::class)->orderBy('id');
    }
}
