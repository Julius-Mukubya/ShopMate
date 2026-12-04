<?php

namespace App\Models;

use App\Enums\BrokerPricingModel;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property int $user_id
 * @property string $business_name
 * @property string|null $category
 * @property string|null $location
 * @property string|null $description
 * @property string|null $logo_path
 * @property bool $is_accepting_brokers
 * @property BrokerPricingModel|null $broker_pricing_model
 * @property string|null $default_commission_rate
 * @property string|null $max_markup_percent
 * @property string|null $min_order_value
 * @property bool $is_verified
 * @property Carbon|CarbonImmutable|null $created_at
 */
#[Fillable([
    'user_id',
    'business_name',
    'category',
    'location',
    'description',
    'logo_path',
    'is_accepting_brokers',
    'broker_pricing_model',
    'default_commission_rate',
    'max_markup_percent',
    'min_order_value',
    'is_verified',
])]
class SellerProfile extends Model
{
    /** @var array<string, mixed> New profiles use markup terms. */
    protected $attributes = [
        'broker_pricing_model' => 'markup',
    ];

    protected function casts(): array
    {
        return [
            'is_accepting_brokers' => 'boolean',
            'broker_pricing_model' => BrokerPricingModel::class,
            'default_commission_rate' => 'decimal:2',
            'max_markup_percent' => 'decimal:2',
            'min_order_value' => 'decimal:2',
            'is_verified' => 'boolean',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return HasMany<ShopMembership, $this> */
    public function memberships(): HasMany
    {
        return $this->hasMany(ShopMembership::class, 'shop_id');
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path === null
            ? null
            : Storage::disk((string) config('catalog.images.disk', 'public'))->url($this->logo_path);
    }
}
