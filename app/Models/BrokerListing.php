<?php

namespace App\Models;

use App\Enums\BrokerListingStatus;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $broker_id
 * @property int $seller_id
 * @property int $product_id
 * @property int $broker_application_id
 * @property string $markup_percent
 * @property string $listing_price
 * @property BrokerListingStatus $status
 * @property Carbon|CarbonImmutable|null $created_at
 * @property Carbon|CarbonImmutable|null $updated_at
 */
#[Fillable([
    'broker_id',
    'seller_id',
    'product_id',
    'broker_application_id',
    'markup_percent',
    'listing_price',
    'status',
])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class BrokerListing extends Model
{
    use ProtectsHistory;

    protected function casts(): array
    {
        return [
            'markup_percent' => 'decimal:2',
            'listing_price' => 'decimal:2',
            'status' => BrokerListingStatus::class,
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

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /** @return BelongsTo<BrokerApplication, $this> */
    public function application(): BelongsTo
    {
        return $this->belongsTo(BrokerApplication::class, 'broker_application_id');
    }
}
