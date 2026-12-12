<?php

namespace App\Support\Marketplace;

use Illuminate\Support\Collection;

/**
 * Decides which offer of a product represents it when a list can only show a
 * few. This is the single place to add what should earn visibility later
 * (a trader's activity, genuine traffic, completed sales, customer
 * satisfaction). Which strategy is used is set in config('catalog.offers.ranking').
 */
interface OfferRanking
{
    /**
     * The offers of one product, best first. It must not drop offers and must
     * give the same answer to every visitor at the same moment, so pages stay
     * cacheable and results do not jump between requests.
     *
     * @param  Collection<int, Offer>  $offers  supplier first, then brokers by listing id
     * @return Collection<int, Offer>
     */
    public function order(Collection $offers, int $productId): Collection;
}
