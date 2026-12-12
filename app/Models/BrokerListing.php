<?php

namespace App\Models;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerEarningModel;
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
 * @property string $earning_model
 * @property string|null $commission_percent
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
    'earning_model',
    'commission_percent',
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
            'commission_percent' => 'decimal:2',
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
        // The lowest of the platform cap, the partnership's limit and the
        // product's own limit (SQLite and MariaDB share no LEAST function).
        // Placeholders are cast to DECIMAL: MariaDB turns COALESCE(decimal, ?) into text
        // when the binding is a string, and the comparisons would then be alphabetical.
        $number = 'CAST(? AS DECIMAL(10,2))';
        $partnership = "COALESCE(broker_applications.max_markup_percent, {$number})";
        $own = "COALESCE(priced.broker_earning_percent, {$number})";
        $partnerOrPlatform = "(CASE WHEN {$partnership} < {$number} THEN {$partnership} ELSE {$number} END)";
        $lowest = "(CASE WHEN {$own} < {$partnerOrPlatform} THEN {$own} ELSE {$partnerOrPlatform} END)";

        $query->where('broker_listings.status', BrokerListingStatus::Active)
            ->whereHas('product', fn (Builder $product) => $product->published()->where('products.is_resellable', true))
            ->whereHas('broker', fn (Builder $broker) => $broker->activeBroker())
            ->whereExists(fn ($application) => $application->select(DB::raw(1))
                ->from('broker_applications')
                ->join('products as priced', 'priced.id', '=', 'broker_listings.product_id')
                ->whereColumn('broker_applications.id', 'broker_listings.broker_application_id')
                ->where('broker_applications.status', BrokerApplicationStatus::Approved)
                ->where(fn ($terms) => $terms
                    // Commission: sold at the supplier's price, on the commission the supplier set now.
                    ->where(fn ($commission) => $commission
                        ->where('priced.broker_earning_model', BrokerEarningModel::Commission->value)
                        ->where('broker_listings.earning_model', BrokerEarningModel::Commission->value)
                        ->whereNotNull('priced.broker_earning_percent')
                        ->whereColumn('broker_listings.commission_percent', 'priced.broker_earning_percent'))
                    // Markup: markup terms on the partnership and a price inside the lowest limit.
                    ->orWhere(fn ($markupTerms) => $markupTerms
                        ->where('priced.broker_earning_model', BrokerEarningModel::Markup->value)
                        ->where('broker_listings.earning_model', BrokerEarningModel::Markup->value)
                        ->whereIn('broker_applications.pricing_model', $markup)
                        ->whereColumn('broker_listings.listing_price', '>=', 'priced.price')
                        ->whereRaw(
                            "broker_listings.listing_price <= ROUND(priced.price * (1 + {$lowest} / 100.0), 2)",
                            array_fill(0, 10, (float) $cap),
                        ))));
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
