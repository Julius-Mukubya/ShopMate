<?php

namespace App\Models;

use App\Enums\BrokerPricingModel;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $user_id
 * @property string $business_name
 * @property string|null $category
 * @property string|null $location
 * @property string|null $description
 * @property bool $is_accepting_brokers
 * @property BrokerPricingModel $broker_pricing_model
 * @property string $default_commission_rate
 * @property string $max_markup_percent
 * @property string $min_order_value
 * @property bool $is_verified
 */
#[Fillable([
    'user_id',
    'business_name',
    'category',
    'location',
    'description',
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
}
