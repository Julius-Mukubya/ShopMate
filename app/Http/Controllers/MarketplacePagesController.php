<?php

namespace App\Http\Controllers;

use App\Enums\BrokerListingStatus;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RequestOffer;
use App\Models\SellerProfile;
use App\Models\ShopFollow;
use App\Models\SourcingRequest;
use App\Models\WishlistItem;
use App\Services\BrokerPricingService;
use App\Support\BrokerOffers;
use App\Support\BusinessAccess;
use App\Support\Catalog;
use App\Support\ProductFilters;
use App\Support\ShopDirectory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class MarketplacePagesController extends Controller
{
    public function helpCenter(): Response
    {
        return Inertia::render('marketplace/help');
    }

    public function categoriesAll(): Response
    {
        $counts = Product::query()->published()
            ->selectRaw('category, count(*) as total')
            ->groupBy('category')
            ->pluck('total', 'category');

        return Inertia::render('marketplace/categories', [
            'categories' => array_map(
                fn (array $category): array => [...$category, 'productCount' => (int) ($counts[$category['id']] ?? 0)],
                Catalog::categories(),
            ),
        ]);
    }

    public function categoryIndex(Request $request): Response
    {
        return $this->listing($request, 'skincare');
    }

    public function category(Request $request, string $category): Response
    {
        abort_unless(config("catalog.categories.{$category}") !== null, 404);

        return $this->listing($request, $category);
    }

    public function products(Request $request): Response
    {
        return $this->listing($request, null);
    }

    /** The all-products and category pages are the same list with filters. */
    private function listing(Request $request, ?string $categoryId): Response
    {
        $filters = ProductFilters::fromRequest($request, $categoryId);

        return Inertia::render($categoryId === null ? 'marketplace/products' : 'marketplace/category', [
            'categoryId' => $categoryId,
            'categories' => Catalog::categories(),
            'filters' => $filters->toArray(),
            'facets' => $filters->facets(),
            'products' => $this->withBrokerOffers($filters->apply(Catalog::products())
                ->orderByDesc('products.id')
                ->paginate((int) config('catalog.per_page', 24))
                ->withQueryString()),
        ]);
    }

    public function suppliers(Request $request): Response
    {
        $filters = ShopDirectory::fromRequest($request);
        // Featured and new shops introduce the page; a filtered list skips them.
        $intro = ! $filters->isFiltered() && $request->integer('page', 1) <= 1;
        $user = $request->user();

        return Inertia::render('marketplace/suppliers', [
            'filters' => $filters->toArray(),
            'categories' => collect(ShopDirectory::CATEGORIES)
                ->map(fn (string $id): array => ['id' => $id, 'name' => Catalog::categoryName($id) ?? $id])
                ->values(),
            'locations' => ShopDirectory::LOCATIONS,
            'shops' => $filters->results()
                ->paginate((int) config('catalog.per_page', 24))
                ->withQueryString()
                ->through(fn (SellerProfile $profile): array => ShopDirectory::card($profile)),
            'featured' => $intro ? ShopDirectory::featured() : [],
            'newShops' => $intro ? ShopDirectory::newest() : [],
            'following' => $user === null ? [] : ShopFollow::query()->where('user_id', $user->id)->pluck('seller_id'),
        ]);
    }

    public function supplierDetail(Request $request, int $supplierId): Response
    {
        $profile = Catalog::shops()->where('user_id', $supplierId)->firstOrFail();
        $user = $request->user();

        return Inertia::render('marketplace/supplier-detail', [
            'supplierId' => $supplierId,
            'shop' => Catalog::shop($profile),
            'canApply' => $user !== null && $user->id !== $supplierId
                && BusinessAccess::partnershipBlock($user) === null,
            // Why a signed-in visitor cannot apply, in words, when that is why.
            'applyBlocked' => $user === null || $user->id === $supplierId ? null : BusinessAccess::partnershipBlock($user),
            // A customer who could ask to become a broker first.
            'canBecomeBroker' => $user !== null && BusinessAccess::brokerBlock($user) === null,
            'applicationStatus' => $user === null ? null : BrokerApplication::query()
                ->where('broker_id', $user->id)
                ->where('seller_id', $supplierId)
                ->value('status'),
            'products' => Catalog::products()
                ->where('seller_id', $supplierId)
                ->latest()
                ->paginate((int) config('catalog.per_page', 24))
                ->through(fn (Product $product): array => Catalog::card($product)),
        ]);
    }

    /**
     * Cards for the products a shopper viewed, kept in their browser as ids,
     * in the order given. Unpublished ones are left out.
     */
    public function viewed(Request $request): JsonResponse
    {
        $ids = array_slice(array_values(array_unique(array_filter(
            array_map('intval', explode(',', is_string($request->query('ids')) ? $request->query('ids') : '')),
            fn (int $id): bool => $id > 0,
        ))), 0, 12);
        $products = Catalog::products()->whereIn('products.id', $ids)->get()->keyBy('id');
        $cards = [];

        foreach ($ids as $id) {
            $product = $products->get($id);

            if ($product instanceof Product) {
                $cards[] = Catalog::card($product);
            }
        }

        return response()->json($cards);
    }

    public function requests(Request $request): Response
    {
        $status = is_string($request->query('status')) ? $request->query('status') : '';

        return Inertia::render('marketplace/requests', [
            'status' => $status,
            'categories' => Catalog::categories(),
            // Filled in from the "Request a product" box.
            'draft' => [
                'open' => $request->query('new') === '1',
                'title' => is_string($request->query('title')) ? mb_substr($request->query('title'), 0, 255) : '',
            ],
            'requests' => SourcingRequest::query()
                ->with('buyer:id,name')
                ->withCount('offers')
                ->when($status !== '', fn ($q) => $q->where('status', $status))
                ->latest()
                ->orderByDesc('id')
                ->paginate((int) config('catalog.per_page', 24))
                ->withQueryString()
                ->through(fn (SourcingRequest $item): array => Catalog::request($item)),
        ]);
    }

    public function requestDetail(int $requestId): Response
    {
        $request = SourcingRequest::query()
            ->with(['buyer:id,name', 'offers.user:id,name'])
            ->withCount('offers')
            ->findOrFail($requestId);

        return Inertia::render('marketplace/request-detail', [
            'requestId' => $requestId,
            'dbRequest' => [
                ...Catalog::request($request),
                'buyerId' => $request->buyer_id,
                'offers' => $request->offers->map(fn (RequestOffer $offer): array => [
                    'id' => $offer->id,
                    'sellerName' => $offer->user->name,
                    'offererType' => $offer->offerer_type,
                    'unitPrice' => (float) $offer->unit_price,
                    'deliveryEstimate' => $offer->delivery_estimate,
                    'notes' => $offer->notes,
                    'status' => $offer->status,
                ])->values()->all(),
            ],
        ]);
    }

    public function productDetail(Request $request, int $productId, BrokerPricingService $pricing): Response
    {
        $product = Catalog::products()
            ->with([
                'images',
                'details',
                'reviews.user:id,name',
                'brokerListings' => fn ($query) => $query
                    ->where('status', BrokerListingStatus::Active)
                    ->with(['broker:id,name,role,can_broker,suspended_at', 'broker.brokerProfile', 'application']),
            ])
            ->findOrFail($productId);

        $card = Catalog::card($product);
        $listings = $product->brokerListings
            ->filter(fn (BrokerListing $listing): bool => $pricing->isListingSellable($listing, $product));

        // The buyable choices: each variant, or the product itself.
        $choices = $product->variants->isEmpty()
            ? collect([null])
            : $product->variants;

        $options = $choices->map(function (?ProductVariant $variant) use ($product, $listings, $pricing, $card): array {
            $free = $product->freeStock($variant);
            $offers = collect([[
                'brokerListingId' => null,
                'sellerId' => $product->seller_id,
                'shopHref' => "/suppliers/{$product->seller_id}",
                'seller' => $card['seller'],
                'sellerType' => 'supplier',
                'price' => (float) $pricing->unitPrice($product, null, $variant),
            ]])->concat($listings->map(fn (BrokerListing $listing): array => [
                'brokerListingId' => $listing->id,
                'sellerId' => $listing->broker_id,
                'seller' => BrokerOffers::shopName($listing),
                'shopHref' => BrokerOffers::shopHref($listing),
                'sellerType' => 'broker',
                'price' => (float) $pricing->unitPrice($product, $listing, $variant),
            ]));

            return [
                'variantId' => $variant?->id,
                'label' => $variant?->label(),
                'available' => $free,
                'stock' => Catalog::stockLabel($free),
                'offers' => $offers->values()->all(),
            ];
        });

        $user = $request->user();

        // A shared link names the broker's offer; it is honoured only while that
        // listing is still sellable, otherwise the supplier's own offer is shown.
        $requested = $request->integer('brokerListingId');

        return Inertia::render('marketplace/product-detail', [
            'productId' => $productId,
            'selectedListingId' => $requested > 0 && $listings->contains('id', $requested) ? $requested : null,
            'isWishlisted' => $user !== null && WishlistItem::query()
                ->where('user_id', $user->id)
                ->where('product_id', $product->id)
                ->exists(),
            'product' => [
                ...$card,
                'sellerId' => $product->seller_id,
                'description' => $product->description,
                'categoryId' => $product->category,
                'categoryName' => Catalog::categoryName($product->category),
                'subcategory' => $product->subcategory,
                'details' => Catalog::detailRows($product),
                'images' => $product->images->map(fn ($image): array => [
                    'url' => $image->url(),
                    'thumbnail' => $image->thumbnailUrl(),
                ])->values()->all(),
                'options' => $options->values()->all(),
                'reviews' => $product->reviews->map(fn ($review): array => [
                    'id' => $review->id,
                    'author' => $review->user->name,
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'verified' => $review->isVerified(),
                    'createdAt' => $review->created_at?->toDateString(),
                ])->values()->all(),
            ],
            'related' => BrokerOffers::cards(Catalog::products()
                ->where('category', $product->category)
                ->whereKeyNot($product->id)
                ->latest()
                ->limit(6)
                ->get()),
        ]);
    }

    /**
     * A page of products as cards, each supplier product followed by the broker
     * offers chosen for it.
     *
     * @param  LengthAwarePaginator<int, Product>  $page
     * @return LengthAwarePaginator<int, array<string, mixed>>
     */
    private function withBrokerOffers(LengthAwarePaginator $page): LengthAwarePaginator
    {
        /** @var Collection<int, Product> $products */
        $products = $page->getCollection();

        return $page->setCollection(collect(BrokerOffers::cards($products)));
    }
}
