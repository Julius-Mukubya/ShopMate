<?php

namespace App\Support;

use App\Models\BrokerListing;
use App\Models\Product;
use App\Seo\ProductSeo;
use App\Services\BrokerPricingService;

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
                'href' => ProductSeo::path($product)."?brokerListingId={$listing->id}",
            ],
        ];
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
