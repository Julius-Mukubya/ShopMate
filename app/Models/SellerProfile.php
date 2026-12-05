<?php

namespace App\Models;

use App\Enums\BrokerPricingModel;
use App\Enums\UserRole;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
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
 * @property BrokerPricingModel $broker_pricing_model
 * @property string $default_commission_rate
 * @property string $max_markup_percent
 * @property string $min_order_value
 * @property bool $is_verified
 * @property string|null $district
 * @property string|null $town
 * @property string|null $phone
 * @property string|null $email
 * @property string $status
 * @property string|null $status_reason
 * @property string|null $delivery_policy
 * @property string|null $returns_policy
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
    'district',
    'town',
    'latitude',
    'longitude',
    'phone',
    'email',
    'status',
    'status_reason',
    'delivery_policy',
    'returns_policy',
])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class SellerProfile extends Model
{
    use ProtectsHistory;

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

    /**
     * Shops whose owner may sell now: not suspended, selling not turned off.
     *
     * @param  Builder<SellerProfile>  $query
     */
    public function scopeOpen(Builder $query): void
    {
        $query->whereHas('user', fn (Builder $owner) => $owner
            ->whereNull('suspended_at')
            ->where(fn (Builder $access) => $access
                ->where('role', UserRole::Seller)
                ->orWhere('can_sell', true)))
            ->where('seller_profiles.status', '!=', 'paused');
    }

    public function isPaused(): bool
    {
        return $this->status === 'paused';
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path === null
            ? null
            : Storage::disk((string) config('catalog.images.disk', 'public'))->url($this->logo_path);
    }
}
