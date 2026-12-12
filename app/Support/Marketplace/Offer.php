<?php

namespace App\Support\Marketplace;

use App\Models\BrokerListing;
use App\Models\Product;

/**
 * One way to buy a product: from its supplier, or from a broker's listing of
 * it. A ranking strategy orders offers; they all share one product record.
 */
final readonly class Offer
{
    public function __construct(
        public Product $product,
        /** Null for the supplier's own offer. */
        public ?BrokerListing $listing = null,
    ) {}

    public function isBroker(): bool
    {
        return $this->listing !== null;
    }

    /** Stable and unique among the offers of one product. */
    public function key(): string
    {
        return $this->listing === null ? 's' : "b{$this->listing->id}";
    }
}
