<?php

namespace App\Support;

use App\Enums\BrokerListingStatus;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Services\BrokerPricingService;
use App\Support\Marketplace\Offer;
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
            ->with(['broker:id,name,role,can_broker,suspended_at', 'broker.brokerProfile', 'application'])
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
            'seller' => self::shopName($listing),
            'sellerId' => $listing->broker_id,
            'location' => null,
            'isVerified' => false,
            'offer' => [
                'listingId' => $listing->id,
                'brokerId' => $listing->broker_id,
                'brokerName' => self::shopName($listing),
                'shopHref' => self::shopHref($listing),
                'supplier' => $card['seller'],
                'href' => "/product/{$product->id}?brokerListingId={$listing->id}",
            ],
        ];
    }

    /**
     * The cards for a list of products: one per product. Which offer stands for
     * it (the supplier's or a broker's) is decided by the configured
     * OfferRanking, so no trader has a fixed place. Product pages show all.
     *
     * @param  Collection<int, Product>  $products
     * @return list<array<string, mixed>>
     */
    public static function cards(Collection $products): array
    {
        $eligible = self::eligible($products);
        $ranking = app((string) config('catalog.offers.ranking'));
        $show = max(1, (int) config('catalog.offers.per_product', 1));
        $cards = [];

        foreach ($products as $product) {
            $offers = collect([new Offer($product)])
                ->concat($eligible->get($product->id, collect())->map(fn (BrokerListing $listing): Offer => new Offer($product, $listing)));

            foreach ($ranking->order($offers, $product->id)->take($show) as $offer) {
                $cards[] = $offer->listing === null ? Catalog::card($product) : self::card($product, $offer->listing);
            }
        }

        return $cards;
    }

    /** The broker's shop name, as shoppers see it. */
    public static function shopName(BrokerListing $listing): string
    {
        return $listing->broker->brokerProfile->display_name ?? $listing->broker->name;
    }

    /** The broker's own storefront address. */
    public static function shopHref(BrokerListing $listing): string
    {
        return $listing->broker->brokerProfile?->url() ?? "/brokers/{$listing->broker_id}";
    }
}
