<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $code
 * @property string $type
 * @property int $value
 * @property int|null $min_order_amount
 * @property int|null $max_uses
 * @property int $uses_count
 * @property CarbonInterface|null $starts_at
 * @property CarbonInterface|null $expires_at
 * @property bool $is_active
 */
class Coupon extends Model
{
    protected $fillable = [
        'code',
        'type',
        'value',
        'min_order_amount',
        'max_uses',
        'uses_count',
        'starts_at',
        'expires_at',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    /** @return HasMany<CouponRedemption, $this> */
    public function redemptions(): HasMany
    {
        return $this->hasMany(CouponRedemption::class);
    }

    public function isValidForAmount(int $orderAmount): bool
    {
        if (! $this->is_active) {
            return false;
        }
        if ($this->starts_at !== null && Carbon::parse($this->starts_at)->isFuture()) {
            return false;
        }
        if ($this->expires_at !== null && Carbon::parse($this->expires_at)->isPast()) {
            return false;
        }
        if ($this->max_uses !== null && $this->uses_count >= $this->max_uses) {
            return false;
        }
        if ($this->min_order_amount !== null && $orderAmount < $this->min_order_amount) {
            return false;
        }

        return true;
    }

    public function calculateDiscount(int $orderAmount): int
    {
        if (! $this->isValidForAmount($orderAmount)) {
            return 0;
        }

        if ($this->type === 'percentage') {
            return min($orderAmount, (int) round($orderAmount * ($this->value / 100)));
        }

        return min($orderAmount, $this->value);
    }
}
