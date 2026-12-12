<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $order_id
 * @property int $product_id
 * @property int|null $product_variant_id
 * @property int $quantity
 * @property string $status
 * @property CarbonInterface $expires_at
 */
#[Fillable(['order_id', 'product_id', 'product_variant_id', 'quantity', 'status', 'expires_at'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class StockReservation extends Model
{
    use ProtectsHistory;

    public const HELD = 'held';

    public const COMMITTED = 'committed';

    public const RELEASED = 'released';

    /** The units of a cancelled order went back on the shelf. Happens once. */
    public const RESTORED = 'restored';

    protected function casts(): array
    {
        return ['quantity' => 'integer', 'expires_at' => 'datetime'];
    }

    /**
     * Holds that still keep units away from other buyers. Expired holds simply
     * stop counting, so no scheduled job is needed to free stock.
     *
     * @param  Builder<StockReservation>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('status', self::HELD)->where('expires_at', '>', now());
    }

    public function isActive(): bool
    {
        return $this->status === self::HELD && $this->expires_at->isFuture();
    }
}
