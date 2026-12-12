<?php

namespace App\Http\Controllers;

use App\Models\BrokerProfile;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Support\Catalog;
use App\Support\ProductFilters;
use App\Support\ShopDirectory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * What the header search shows while a shopper types: the real products and
 * shops that match, the categories whose name matches, and how many more
 * there are. It uses the same filters as the product and shop pages, so the
 * "see all" links open exactly what is counted here.
 */
class SearchSuggestionsController extends Controller
{
    private const MIN_LENGTH = 2;

    private const PRODUCTS = 5;

    private const SHOPS = 3;

    private const BROKERS = 3;

    public function __invoke(Request $request): JsonResponse
    {
        $term = mb_substr(trim((string) $request->query('q', '')), 0, 100);
        $empty = ['query' => $term, 'products' => [], 'productTotal' => 0, 'shops' => [], 'shopTotal' => 0, 'brokers' => [], 'brokerTotal' => 0, 'categories' => []];

        if (mb_strlen($term) < self::MIN_LENGTH) {
            return response()->json($empty);
        }

        $search = $request->duplicate(['search' => $term]);
        // A product is only shown with a photo, here and on the pages.
        $products = ProductFilters::fromRequest($search, null)->apply(Catalog::products())->whereHas('primaryImage');
        $shops = ShopDirectory::fromRequest($search)->results();

        $productTotal = (clone $products)->toBase()->getCountForPagination();
        $shopTotal = (clone $shops)->toBase()->getCountForPagination();
        $brokers = BrokerProfile::query()
            ->where('status', 'active')
            ->whereHas('user', fn (Builder $user) => $user->activeBroker())
            ->where('display_name', 'like', '%'.addcslashes($term, '%_'.chr(92)).'%')
            ->orderBy('display_name');
        $brokerTotal = (clone $brokers)->toBase()->getCountForPagination();

        $lower = mb_strtolower($term);

        return response()->json([
            'query' => $term,
            'products' => $products->orderByDesc('products.id')->limit(self::PRODUCTS)->get()
                ->map(function (Product $product): array {
                    $card = Catalog::card($product);

                    return [
                        'id' => $card['id'],
                        'name' => $card['name'],
                        'price' => $card['price'],
                        'priceVaries' => $card['priceVaries'],
                        'image' => $card['image'],
                        'seller' => $card['seller'],
                        'stock' => $card['stock'],
                        'inStock' => $card['inStock'],
                    ];
                })->values()->all(),
            'productTotal' => $productTotal,
            'shops' => $shops->limit(self::SHOPS)->get()
                ->map(function (SellerProfile $profile): array {
                    $shop = Catalog::shop($profile);

                    return [
                        'id' => $shop['id'],
                        'name' => $shop['name'],
                        'logo' => $shop['logo'],
                        'category' => $shop['category'],
                        'isVerified' => (bool) $shop['isVerified'],
                    ];
                })->all(),
            'shopTotal' => $shopTotal,
            'brokers' => $brokers->limit(self::BROKERS)->get()
                ->map(fn (BrokerProfile $broker): array => ['id' => $broker->user_id, 'name' => $broker->display_name, 'slug' => $broker->slug, 'logo' => $broker->logoUrl()])
                ->all(),
            'brokerTotal' => $brokerTotal,
            'categories' => collect(Catalog::categories())
                ->filter(fn (array $category): bool => str_contains(mb_strtolower($category['name']), $lower))
                ->take(3)
                ->map(fn (array $category): array => ['id' => $category['id'], 'name' => $category['name']])
                ->values()
                ->all(),
        ]);
    }
}
