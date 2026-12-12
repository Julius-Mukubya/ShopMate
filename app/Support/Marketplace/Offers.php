<?php

namespace App\Support\Marketplace;

use App\Models\BrokerListing;
use App\Models\Product;
use App\Support\BrokerOffers;
use App\Support\Catalog;
use Illuminate\Contracts\Pagination\LengthAwarePaginator as Paginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use stdClass;

/**
 * The marketplace as a list of trader listings over one set of products.
 *
 * A product is stored once. Each trader that can sell it right now (its
 * supplier, and every broker holding a buyable listing) is one listing in the
 * list, so the same product may appear several times under different shops.
 * Filtering, ordering, counting and paging all happen in the database over the
 * listings, so a page and its total always agree. Product data is then read
 * once, from the product record.
 */
final class Offers
{
    /**
     * @param  Builder<Product>  $products  the products in scope (filters applied, no ordering)
     * @param  string  $sort  recommended (the ranking), newest, price-asc, price-desc or discount
     */
    public static function query(Builder $products, string $sort = 'recommended'): QueryBuilder
    {
        $ids = $products->clone()->withoutEagerLoads()->reorder()->select('products.id');

        $supplier = DB::table('products')
            ->whereIn('products.id', $ids)
            ->selectRaw('products.id as product_id, NULL as listing_id, products.seller_id as trader_id, products.price as price, products.id * 2 as seed, products.id as recency, (COALESCE(products.compare_at_price, products.price) - products.price) / products.price as discount');

        $brokers = DB::table('broker_listings')
            ->join('products', 'products.id', '=', 'broker_listings.product_id')
            ->whereIn('broker_listings.id', BrokerListing::query()->buyable()->select('broker_listings.id'))
            ->whereIn('broker_listings.product_id', $ids)
            ->selectRaw('broker_listings.product_id as product_id, broker_listings.id as listing_id, broker_listings.broker_id as trader_id, broker_listings.listing_price as price, broker_listings.id * 2 + 1 as seed, products.id as recency, 0 as discount');

        $listings = DB::query()->fromSub($supplier->unionAll($brokers), 'listings');

        match ($sort) {
            'price-asc' => $listings->orderBy('price')->orderBy('seed'),
            'price-desc' => $listings->orderByDesc('price')->orderBy('seed'),
            'discount' => $listings->orderByDesc('discount')->orderBy('seed'),
            'newest' => $listings->orderByDesc('recency')->orderBy('seed'),
            default => app((string) config('catalog.offers.ranking'))->apply($listings),
        };

        return $listings;
    }

    /**
     * One page of cards, with the total counted over listings.
     *
     * @param  Builder<Product>  $products
     * @return LengthAwarePaginator<int, array<string, mixed>>
     */
    public static function page(Builder $products, string $sort, int $perPage): Paginator
    {
        $page = self::query($products, $sort)->paginate($perPage);

        return new LengthAwarePaginator(
            self::cards(collect($page->items())->map(fn ($row): stdClass => (object) (array) $row)),
            $page->total(),
            $page->perPage(),
            $page->currentPage(),
            ['path' => LengthAwarePaginator::resolveCurrentPath()],
        );
    }

    /**
     * The first listings of a list, for a row of cards.
     *
     * @param  Builder<Product>  $products
     * @param  list<string>  $except  card keys already shown on the page
     * @return list<array<string, mixed>>
     */
    public static function take(Builder $products, string $sort, int $limit, array $except = []): array
    {
        // Ask for a few more than needed, then drop the ones shown above.
        $rows = self::query($products, $sort)->limit($limit + count($except))->get();
        $cards = array_filter(self::cards($rows), fn (array $card): bool => ! in_array($card['key'], $except, true));

        return array_slice(array_values($cards), 0, $limit);
    }

    /**
     * Cards, in the order of the rows given.
     *
     * @param  Collection<int, stdClass>  $rows
     * @return list<array<string, mixed>>
     */
    public static function cards(Collection $rows): array
    {
        if ($rows->isEmpty()) {
            return [];
        }

        $products = Catalog::products()->whereIn('products.id', $rows->pluck('product_id')->unique())->get()->keyBy('id');
        $listings = BrokerListing::query()
            ->whereIn('id', $rows->pluck('listing_id')->filter()->unique())
            ->with(['broker:id,name,role,can_broker,suspended_at', 'broker.brokerProfile'])
            ->get()
            ->keyBy('id');
        $cards = [];

        foreach ($rows as $row) {
            $product = $products->get((int) $row->product_id);
            $listing = $row->listing_id === null ? null : $listings->get((int) $row->listing_id);

            if (! $product instanceof Product || ($row->listing_id !== null && ! $listing instanceof BrokerListing)) {
                continue;
            }

            $cards[] = $listing === null ? Catalog::card($product) : BrokerOffers::card($product, $listing);
        }

        return $cards;
    }
}
