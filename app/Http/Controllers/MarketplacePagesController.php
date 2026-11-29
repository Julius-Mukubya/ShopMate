<?php

namespace App\Http\Controllers;

use App\Enums\BrokerListingStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\WishlistItem;
use App\Services\BrokerPricingService;
use App\Support\Catalog;
use Illuminate\Http\Request;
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
        $text = fn (string $key): string => is_string($request->query($key)) ? trim($request->query($key)) : '';
        $filters = [
            'search' => mb_substr($text('search'), 0, 100),
            'category' => $categoryId ?? $text('category'),
            'subcategory' => $text('subcategory'),
            'min' => is_numeric($text('min')) ? $text('min') : '',
            'max' => is_numeric($text('max')) ? $text('max') : '',
            'verified' => $request->boolean('verified'),
            'sort' => in_array($text('sort'), ['price-asc', 'price-desc'], true) ? $text('sort') : 'newest',
        ];

        $query = Catalog::products()
            ->when($filters['category'] !== '', fn ($q) => $q->where('category', $filters['category']))
            ->when($filters['subcategory'] !== '', fn ($q) => $q->where('subcategory', $filters['subcategory']))
            ->when($filters['min'] !== '', fn ($q) => $q->where('price', '>=', $filters['min']))
            ->when($filters['max'] !== '', fn ($q) => $q->where('price', '<=', $filters['max']))
            ->when($filters['verified'], fn ($q) => $q->whereHas('seller.sellerProfile', fn ($p) => $p->where('is_verified', true)));

        if ($filters['search'] !== '') {
            $like = '%'.mb_strtolower($filters['search']).'%';
            $query->where(fn ($q) => $q
                ->whereRaw('LOWER(products.name) LIKE ?', [$like])
                ->orWhereRaw('LOWER(products.description) LIKE ?', [$like])
                ->orWhereHas('seller.sellerProfile', fn ($p) => $p->whereRaw('LOWER(business_name) LIKE ?', [$like])));
        }

        match ($filters['sort']) {
            'price-asc' => $query->orderBy('price'),
            'price-desc' => $query->orderByDesc('price'),
            default => $query->latest(),
        };

        return Inertia::render($categoryId === null ? 'marketplace/products' : 'marketplace/category', [
            'categoryId' => $categoryId,
            'categories' => Catalog::categories(),
            'filters' => $filters,
            'products' => $query->orderByDesc('id')
                ->paginate((int) config('catalog.per_page', 24))
                ->withQueryString()
                ->through(fn (Product $product): array => Catalog::card($product)),
        ]);
    }

    public function suppliers(Request $request): Response
    {
        $accepting = $request->boolean('accepting');

        return Inertia::render('marketplace/suppliers', [
            'accepting' => $accepting,
            'shops' => Catalog::shops()
                ->when($accepting, fn ($q) => $q->where('is_accepting_brokers', true))
                ->orderBy('business_name')
                ->paginate((int) config('catalog.per_page', 24))
                ->withQueryString()
                ->through(fn ($profile): array => [
                    ...Catalog::shop($profile),
                    'previews' => Catalog::shopPreviews($profile->user_id),
                ]),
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
                && (in_array($user->role, [UserRole::Broker, UserRole::Customer], true) || $user->canSell()),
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

    public function requests(Request $request): Response
    {
        $status = is_string($request->query('status')) ? $request->query('status') : '';

        return Inertia::render('marketplace/requests', [
            'status' => $status,
            'categories' => Catalog::categories(),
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
                'reviews.user:id,name',
                'brokerListings' => fn ($query) => $query
                    ->where('status', BrokerListingStatus::Active)
                    ->with(['broker:id,name', 'application']),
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
                'seller' => $card['seller'],
                'sellerType' => 'supplier',
                'price' => (float) $pricing->unitPrice($product, null, $variant),
            ]])->concat($listings->map(fn (BrokerListing $listing): array => [
                'brokerListingId' => $listing->id,
                'seller' => $listing->broker->name,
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

        return Inertia::render('marketplace/product-detail', [
            'productId' => $productId,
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
                    'createdAt' => $review->created_at?->toDateString(),
                ])->values()->all(),
            ],
            'related' => Catalog::products()
                ->where('category', $product->category)
                ->whereKeyNot($product->id)
                ->latest()
                ->limit(6)
                ->get()
                ->map(fn (Product $item): array => Catalog::card($item)),
        ]);
    }
}
