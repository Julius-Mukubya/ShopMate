<?php

namespace App\Support;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\User;
use App\Services\BrokerPricingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Where a broker's offer on a supplier's product becomes visible to shoppers.
 *
 * A broker never owns a product or any stock. A listing is only a price and an
 * identity laid over the supplier's record, so every rule here starts from the
 * supplier's published product and the listing rules in BrokerPricingService.
 * Nothing in this class sets a financial rule or a ranking weight.
 */
class BrokerOffers
{
    /**
     * Every listing a shopper may see for these products, oldest first: active,
     * linked to an approved partnership, on markup terms and inside the
     * supplier's current limit, for a published product that is in stock.
     *
     * @param  Collection<int, Product>  $products
     * @return Collection<int, Collection<int, BrokerListing>> listings by product id
     */
    public static function eligible(Collection $products): Collection
    {
        $products = $products->keyBy('id');

        if ($products->isEmpty()) {
            return collect();
        }

        $pricing = app(BrokerPricingService::class);

        return BrokerListing::query()
            ->whereIn('product_id', $products->keys())
            ->where('status', BrokerListingStatus::Active)
            ->with(['broker:id,name,role,can_broker,suspended_at', 'application'])
            ->orderBy('id')
            ->get()
            ->filter(function (BrokerListing $listing) use ($products, $pricing): bool {
                $product = $products->get($listing->product_id);

                return $product instanceof Product
                    && $product->totalFreeStock() !== 0
                    && $pricing->isListingSellable($listing, $product);
            })
            ->groupBy('product_id')
            ->map(fn (Collection $group): Collection => collect($group->values()->all()));
    }

    /**
     * The listings shown in a page of products. A supplier's product always
     * shows as itself; brokers are added next to it, never instead of it. To
     * keep one product from filling a page, at most `per_product` broker
     * offers are shown for it, and the choice rotates each day so every broker
     * with an eligible listing takes a turn. Product pages show them all.
     *
     * @param  Collection<int, BrokerListing>  $listings
     * @return Collection<int, BrokerListing>
     */
    public static function rotate(Collection $listings, int $productId): Collection
    {
        $count = $listings->count();
        $show = min($count, max(0, (int) config('catalog.broker_offers.per_product', 1)));

        if ($show === 0) {
            return collect();
        }

        $start = (intdiv(now()->getTimestamp(), 86400) + $productId) % $count;

        return $listings->values()->slice($start)->concat($listings->values()->slice(0, $start))->take($show)->values();
    }

    /**
     * A product card showing the broker's own identity and selling price.
     * Everything else (photo, name, stock, reviews) is the supplier's record.
     *
     * @return array<string, mixed>
     */
    public static function card(Product $product, BrokerListing $listing): array
    {
        $pricing = app(BrokerPricingService::class);
        $card = Catalog::card($product);
        $prices = ($product->variants->isEmpty() ? collect([null]) : $product->variants)
            ->map(fn ($variant): float => (float) $pricing->unitPrice($product, $listing, $variant));

        return [
            ...$card,
            'key' => "b{$listing->id}",
            'price' => $prices->min(),
            'priceVaries' => $prices->unique()->count() > 1,
            // A broker's price is a markup, not a discount.
            'compareAtPrice' => null,
            'discountPercent' => null,
            'seller' => $listing->broker->name,
            'sellerId' => $listing->broker_id,
            'location' => null,
            'isVerified' => false,
            'offer' => [
                'listingId' => $listing->id,
                'brokerId' => $listing->broker_id,
                'brokerName' => $listing->broker->name,
                'supplier' => $card['seller'],
                'href' => "/product/{$product->id}?brokerListingId={$listing->id}",
            ],
        ];
    }

    /**
     * The cards for a list of products: each supplier card, followed by the
     * broker offers chosen for it.
     *
     * @param  Collection<int, Product>  $products
     * @return list<array<string, mixed>>
     */
    public static function cards(Collection $products): array
    {
        $eligible = self::eligible($products);
        $cards = [];

        foreach ($products as $product) {
            $cards[] = Catalog::card($product);

            foreach (self::rotate($eligible->get($product->id, collect()), $product->id) as $listing) {
                $cards[] = self::card($product, $listing);
            }
        }

        return $cards;
    }

    /**
     * Listings that could be public: active, on an approved partnership, for a
     * published product. The exact buying rules are checked again per card.
     *
     * @param  Builder<BrokerListing>  $listing
     * @return Builder<BrokerListing>
     */
    public static function visibleListings(Builder $listing): Builder
    {
        return $listing
            ->where('broker_listings.status', BrokerListingStatus::Active)
            ->whereHas('application', fn (Builder $application) => $application->where('status', BrokerApplicationStatus::Approved))
            ->whereHas('product', fn (Builder $product) => $product->published());
    }

    /**
     * How many products each broker can sell right now, by broker id. A broker
     * with none has no public storefront. It applies exactly the rules that
     * allow a purchase, so the directory never lists an empty shop.
     *
     * @return array<int, int>
     */
    public static function storefrontCounts(): array
    {
        $candidates = BrokerListing::query()
            ->tap(fn (Builder $query) => self::visibleListings($query))
            ->pluck('product_id')
            ->unique()
            ->values();

        if ($candidates->isEmpty()) {
            return [];
        }

        $products = Catalog::products()->whereIn('products.id', $candidates)->get();

        $counts = [];

        foreach (self::eligible($products) as $listings) {
            foreach ($listings as $listing) {
                $counts[$listing->broker_id] = ($counts[$listing->broker_id] ?? 0) + 1;
            }
        }

        return $counts;
    }

    /**
     * Brokers a shopper can visit, optionally matching a name.
     *
     * @param  array<int, int>  $counts  from storefrontCounts()
     * @return Builder<User>
     */
    public static function storefronts(array $counts, string $search = ''): Builder
    {
        return User::query()
            ->whereNull('suspended_at')
            ->whereIn('id', array_keys($counts))
            ->when($search !== '', fn (Builder $query) => $query->where('name', 'like', '%'.addcslashes($search, '%_\\').'%'))
            ->orderBy('name')
            ->orderBy('id');
    }
}
