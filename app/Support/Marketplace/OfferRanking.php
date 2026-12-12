<?php

namespace App\Support\Marketplace;

use Illuminate\Database\Query\Builder;

/**
 * Orders the marketplace's trader listings. Every list (home rows, search,
 * categories, recommendations) is a list of listings: a supplier's own offer
 * of a product, or a broker's listing of it. Which listing appears, where, and
 * how often is decided here and nowhere else.
 *
 * The strategy receives a query over the listings with these columns:
 *
 *   product_id  the one shared product record
 *   listing_id  the broker listing, or null for the supplier's own offer
 *   trader_id   the account that sells it (supplier or broker)
 *   price       what this trader asks
 *   seed        a number unique to the listing (stable between requests)
 *   recency     the product id, larger meaning newer
 *
 * and adds the ordering. Later strategies can join what they need (traffic,
 * completed sales, ratings, a new trader's chance, a spread of different
 * products) without any page changing. A strategy must not hide listings: it
 * only orders them, and must give every visitor the same order at the same
 * moment so pagination stays exact. Set it in config('catalog.offers.ranking').
 */
interface OfferRanking
{
    public function apply(Builder $listings): void;
}
