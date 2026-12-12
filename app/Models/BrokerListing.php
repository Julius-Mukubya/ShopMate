<?php

namespace App\Models;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use App\Services\BrokerPricingService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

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

    /**
     * Listings a shopper may buy, decided in the database so searching and
     * paging need not load them all. It is the SQL form of
     * BrokerPricingService::isListingSellable(); a test keeps the two equal.
     * Stock is checked on the cards that are shown, not here.
     *
     * @param  Builder<BrokerListing>  $query
     */
    public function scopeSellable(Builder $query): void
    {
        $cap = app(BrokerPricingService::class)->platformMarkupCap();
        $markup = [BrokerPricingModel::Markup->value, BrokerPricingModel::Both->value];

        $query->where('broker_listings.status', BrokerListingStatus::Active)
            ->whereHas('product', fn (Builder $product) => $product->published()->where('products.is_resellable', true))
            ->whereHas('broker', fn (Builder $broker) => $broker->activeBroker())
            ->whereExists(fn ($application) => $application->select(DB::raw(1))
                ->from('broker_applications')
                ->join('products as priced', 'priced.id', '=', 'broker_listings.product_id')
                ->whereColumn('broker_applications.id', 'broker_listings.broker_application_id')
                ->where('broker_applications.status', BrokerApplicationStatus::Approved)
                ->whereIn('broker_applications.pricing_model', $markup)
                ->whereColumn('broker_listings.listing_price', '>=', 'priced.price')
                ->whereRaw(
                    'broker_listings.listing_price <= ROUND(priced.price * (1 + (CASE WHEN COALESCE(broker_applications.max_markup_percent, ?) < ? THEN COALESCE(broker_applications.max_markup_percent, ?) ELSE ? END) / 100.0), 2)',
                    [$cap, $cap, $cap, $cap],
                ));
    }

    /**
     * Sellable and still in stock: what a shopper can buy now. Counts and
     * pages built from this agree with the cards that are shown.
     *
     * @param  Builder<BrokerListing>  $query
     */
    public function scopeBuyable(Builder $query): void
    {
        $query->sellable()
            ->whereHas('product', fn (Builder $product) => $product->inStock());
    }
}
