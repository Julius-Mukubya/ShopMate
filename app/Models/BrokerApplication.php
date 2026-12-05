<?php

namespace App\Models;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerPricingModel;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use App\Observers\PartnershipObserver;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $broker_id
 * @property int $seller_id
 * @property BrokerApplicationStatus $status
 * @property BrokerPricingModel|null $pricing_model
 * @property string|null $commission_rate
 * @property string|null $max_markup_percent
 * @property string|null $pitch_note
 * @property string|null $review_note
 * @property int|null $reviewed_by
 * @property Carbon|CarbonImmutable|null $reviewed_at
 * @property Carbon|CarbonImmutable|null $created_at
 * @property Carbon|CarbonImmutable|null $updated_at
 */
#[Fillable([
    'broker_id',
    'seller_id',
    'status',
    'pricing_model',
    'commission_rate',
    'max_markup_percent',
    'pitch_note',
    'review_note',
    'reviewed_by',
    'reviewed_at',
])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
#[ObservedBy([PartnershipObserver::class])]
class BrokerApplication extends Model
{
    use ProtectsHistory;

    protected function casts(): array
    {
        return [
            'status' => BrokerApplicationStatus::class,
            'pricing_model' => BrokerPricingModel::class,
            'commission_rate' => 'decimal:2',
            'max_markup_percent' => 'decimal:2',
            'reviewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function broker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'broker_id');
    }

    /** @return BelongsTo<User, $this> */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** @return HasMany<BrokerListing, $this> */
    public function listings(): HasMany
    {
        return $this->hasMany(BrokerListing::class);
    }
}
