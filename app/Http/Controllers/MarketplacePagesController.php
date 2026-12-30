<?php

namespace App\Http\Controllers;

use App\Analytics\Identity;
use App\Analytics\Recorder;
use App\Enums\RequestStatus;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\ProductVariant;
use App\Models\SellerProfile;
use App\Models\ShopFollow;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Models\WishlistItem;
use App\Seo\CategorySeo;
use App\Seo\ProductSeo;
use App\Seo\Seo;
use App\Services\BrokerPricingService;
use App\Services\ProductViewService;
use App\Services\RequestOfferService;
use App\Services\RequestPurchaseService;
use App\Services\ReviewService;
use App\Services\SourcingRequestService;
use App\Services\SupportService;
use App\Support\BrokerOffers;
use App\Support\BusinessAccess;
use App\Support\Catalog;
use App\Support\HelpContent;
use App\Support\Marketplace\Offers;
use App\Support\ProductFilters;
use App\Support\RequestRules;
use App\Support\ShopDirectory;
use App\Support\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class MarketplacePagesController extends Controller
{
    public function helpCenter(): Response
    {
        app(Seo::class)->page(Seo::title('Help Centre: Ordering, Delivery and Selling'), 'Answers about buying, paying, delivery, returns, selling and becoming a broker on '.Seo::brand().', the online marketplace for Uganda.', '/help')
            ->crumbs([['name' => 'Home', 'path' => '/'], ['name' => 'Help Centre', 'path' => '/help']])
            ->fallback('<h1>Help Centre</h1><p>Answers about buying, paying, delivery, selling and becoming a broker on '.Seo::brand().'.</p>'
                .collect(HelpContent::faqs())->map(fn (array $faq): string => '<h2>'.e($faq['question']).'</h2><p>'.e($faq['answer']).'</p>')->implode('')
                .'<p><a href="'.e(Seo::url('/')).'">'.Seo::brand().' home</a> · <a href="'.e(Seo::url('/suppliers')).'">Shops and suppliers</a></p>');

        return Inertia::render('marketplace/help', [
            'faqs' => HelpContent::faqs(),
            // Anyone signed in can raise a concern from here; it becomes a ticket with a reference.
            'concernCategories' => collect(SupportService::CATEGORIES)->map(fn (string $label, string $value): array => ['value' => $value, 'label' => $label])->values()->all(),
        ]);
    }

    public function categoriesAll(): Response
    {
        app(Seo::class)->page(Seo::title('All Categories: Shop by Category in Uganda'), 'Browse every category on '.Seo::brand().': electronics, fashion, home and living, beauty, groceries and more, from independent shops in Uganda.', '/categories')
            ->crumbs([['name' => 'Home', 'path' => '/'], ['name' => 'Categories', 'path' => '/categories']])
            ->fallback('<h1>All categories</h1><ul>'.collect(Catalog::categories())->map(fn (array $c): string => '<li><a href="'.e(Seo::url(CategorySeo::path($c['id']))).'">'.e($c['name']).'</a></li>')->implode('').'</ul>');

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
        // The same list as its own category page, which is the address that is indexed.
        $page = $this->listing($request, 'skincare');
        app(Seo::class)->indexable(false);

        return $page;
    }

    public function category(Request $request, string $category): Response
    {
        abort_unless(config("catalog.categories.{$category}") !== null, 404);

        return $this->listing($request, $category);
    }

    /** One type within a category, such as laptops within electronics, at its own address. */
    public function subcategory(Request $request, string $category, string $subcategory): Response
    {
        abort_unless(config("catalog.categories.{$category}") !== null, 404);
        $name = CategorySeo::subcategories($category)[$subcategory] ?? null;
        abort_if($name === null, 404);

        $request->query->set('subcategory', $name);

        return $this->listing($request, $category, $name);
    }

    public function products(Request $request): Response
    {
        return $this->listing($request, null);
    }

    /** The all-products and category pages are the same list with filters. */
    private function listing(Request $request, ?string $categoryId, ?string $subcategory = null): Response
    {
        $filters = ProductFilters::fromRequest($request, $categoryId);
        $products = Offers::page($filters->scope(Product::query()->published()), $filters->sort, (int) config('catalog.per_page', 24))
            ->withQueryString();

        // What people look for, and whether they found anything. Only the first page of a search counts.
        if ($filters->search !== '' && $request->integer('page', 1) <= 1) {
            Recorder::record('search', ['term' => $filters->search, 'results' => $products->total(), 'category' => $categoryId], 'q:'.(Identity::of($request)['session'] ?? 'x').':'.sha1($filters->search).':'.intdiv(now()->getTimestamp(), 300), request: $request, afterCommit: false);
        }

        $seo = app(Seo::class);

        match (true) {
            $categoryId === null => CategorySeo::all($seo, $request, $products->total()),
            $subcategory !== null => CategorySeo::subcategory($seo, $request, $categoryId, $subcategory),
            default => CategorySeo::category($seo, $request, $categoryId),
        };

        return Inertia::render($categoryId === null ? 'marketplace/products' : 'marketplace/category', [
            'categoryId' => $categoryId,
            'categories' => Catalog::categories(),
            'filters' => $filters->toArray(),
            'facets' => $filters->facets(),
            // Every trader's listing is its own result; paging counts listings.
            'products' => $products,
        ]);
    }

    public function suppliers(Request $request): Response
    {
        $filters = ShopDirectory::fromRequest($request);
        $shops = $filters->results()
            ->paginate((int) config('catalog.per_page', 24))
            ->withQueryString()
            ->through(fn (SellerProfile $profile): array => ShopDirectory::card($profile));

        app(Seo::class)->page(Seo::title('Shops and Suppliers in Uganda'), 'Discover independent shops and verified suppliers selling on '.Seo::brand().'. Follow shops, browse their products and order online in Uganda.', '/suppliers')
            ->crumbs([['name' => 'Home', 'path' => '/'], ['name' => 'Shops', 'path' => '/suppliers']])
            ->indexable(! $filters->isFiltered() && $request->integer('page', 1) <= 1 && $shops->total() > 0)
            ->fallback('<h1>Shops and suppliers in Uganda</h1><p>Independent shops and verified suppliers sell on '.Seo::brand().'. Open a shop to see what it sells.</p><ul>'
                .collect($shops->items())->map(fn (array $shop): string => '<li><a href="'.e(Seo::url('/suppliers/'.$shop['id'])).'">'.e((string) $shop['name']).'</a>'
                    .($shop['location'] ? ' · '.e((string) $shop['location']) : '').'</li>')->implode('')
                .'</ul><p><a href="'.e(Seo::url('/')).'">'.Seo::brand().' home</a></p>');
        // Featured and new shops introduce the page; a filtered list skips them.
        $intro = ! $filters->isFiltered() && $request->integer('page', 1) <= 1;
        $user = $request->user();

        return Inertia::render('marketplace/suppliers', [
            'filters' => $filters->toArray(),
            'categories' => collect(ShopDirectory::CATEGORIES)
                ->map(fn (string $id): array => ['id' => $id, 'name' => Catalog::categoryName($id) ?? $id])
                ->values(),
            'locations' => ShopDirectory::LOCATIONS,
            'shops' => $shops,
            'featured' => $intro ? ShopDirectory::featured() : [],
            'newShops' => $intro ? ShopDirectory::newest() : [],
            'following' => $user === null ? [] : ShopFollow::query()->where('user_id', $user->id)->pluck('seller_id'),
        ]);
    }

    public function supplierDetail(Request $request, int $supplierId): Response
    {
        $profile = Catalog::shops()->where('user_id', $supplierId)->firstOrFail();
        $user = $request->user();
        $shopName = (string) $profile->business_name;
        $listed = (int) $profile->getAttribute('products_count');

        app(Seo::class)->page(Seo::title("{$shopName}: Shop Online in Uganda"), "Shop products from {$shopName} on ".Seo::brand().($profile->location ? ', based in '.$profile->location : '').'. Browse their listings, compare prices and order with delivery in Uganda.', '/suppliers/'.$supplierId)
            ->crumbs([['name' => 'Home', 'path' => '/'], ['name' => 'Shops', 'path' => '/suppliers'], ['name' => $shopName, 'path' => '/suppliers/'.$supplierId]])
            ->indexable($listed > 0)
            ->image($profile->logoUrl(), $shopName)
            ->fallback('<h1>'.e($shopName).'</h1><p>'.e(Str::limit((string) $profile->description, 400, '…', true)).'</p>');

        Recorder::record('shop_view', ['seller_id' => $supplierId], 'sv:'.(Identity::of($request)['session'] ?? 'x').':s'.$supplierId.':'.intdiv(now()->getTimestamp(), 600), request: $request, afterCommit: false);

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
    public function viewed(Request $request, ProductViewService $views): JsonResponse
    {
        $user = $request->user();

        // A signed-in person has their own list, kept on their account. Only a visitor who is not signed in uses the
        // list their own browser sends.
        $ids = $user instanceof User
            ? $views->recentFor($user)
            : array_slice(array_values(array_unique(array_filter(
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

    /**
     * Cards for products other customers viewed as well as the given ones.
     * Empty (so the section hides) until enough different customers did.
     */
    public function alsoViewed(Request $request, ProductViewService $views): JsonResponse
    {
        $ids = array_slice(array_values(array_unique(array_filter(
            array_map('intval', explode(',', is_string($request->query('ids')) ? $request->query('ids') : '')),
            fn (int $id): bool => $id > 0,
        ))), 0, 20);

        $found = $views->alsoViewed($ids, $views->viewerKey($request));
        $products = Catalog::products()->whereIn('products.id', $found)->get()->keyBy('id');
        $cards = [];

        foreach ($found as $id) {
            $product = $products->get($id);

            if ($product instanceof Product) {
                $cards[] = Catalog::card($product);
            }
        }

        // One or two products is not a pattern; the section shows only when there is something to browse.
        return response()->json(count($cards) >= 2 ? array_slice($cards, 0, 6) : []);
    }

    public function requests(Request $request): Response
    {
        $status = is_string($request->query('status')) ? $request->query('status') : '';

        // The public list shows requests that can still be answered, plus finished historical ones.
        $query = SourcingRequest::query()
            ->with(['buyer:id,name', 'images'])
            ->withOfferCount()
            ->where(function ($visible): void {
                $visible->live()->orWhereIn('status', [RequestStatus::LegacyAccepted->value, RequestStatus::LegacyClosed->value]);
            });

        if (in_array($status, [RequestStatus::Open->value, RequestStatus::OffersReceived->value], true)) {
            $query->where('status', $status)->live();
        }

        return Inertia::render('marketplace/requests', [
            'status' => $status,
            'categories' => Catalog::categories(),
            'limits' => RequestRules::forForm(),
            // Filled in from the "Request a product" box.
            'draft' => [
                'open' => $request->query('new') === '1',
                'title' => is_string($request->query('title')) ? mb_substr($request->query('title'), 0, 255) : '',
            ],
            'requests' => $query
                ->latest()
                ->orderByDesc('id')
                ->paginate((int) config('catalog.per_page', 24))
                ->withQueryString()
                ->through(fn (SourcingRequest $item): array => Catalog::request($item)),
        ]);
    }

    public function requestDetail(Request $http, int $requestId, SourcingRequestService $requests, RequestOfferService $offers, RequestPurchaseService $purchases): Response|RedirectResponse
    {
        $workspace = Workspace::of($http);

        // A customer who is also a trader reads their own request as a customer.
        if ($workspace !== Workspace::CUSTOMER && SourcingRequest::query()->whereKey($requestId)->where('buyer_id', $http->user()?->id)->exists()) {
            return to_route('requests.show', $requestId);
        }

        $request = SourcingRequest::query()->findOrFail($requestId);
        // A choice that ran out of time lets go as soon as anyone looks, whether or not the scheduler has run.
        $purchases->refresh($request);
        $request = SourcingRequest::query()
            ->with(['buyer:id,name', 'images'])
            ->withOfferCount()
            ->findOrFail($requestId);

        $viewer = $http->user();
        $view = $requests->offersFor($request, $viewer);
        $owner = $view['viewer'] === 'owner';

        // Finished or withdrawn requests are no longer public; only the customer and traders who answered see them.
        $public = in_array($request->effectiveStatus(), [...RequestStatus::live(), RequestStatus::LegacyAccepted->value, RequestStatus::LegacyClosed->value], true);
        abort_unless($public || $view['viewer'] !== 'public', 404);

        return Inertia::render('marketplace/request-detail', [
            'requestId' => $requestId,
            'workspace' => $workspace,
            'limits' => RequestRules::forForm(),
            'dbRequest' => [
                ...Catalog::request($request),
                'images' => $request->images->map(fn ($image): array => ['id' => $image->id, 'url' => $image->url(), 'thumb' => $image->thumbnailUrl()])->values()->all(),
                'viewer' => $view['viewer'],
                'isOwner' => $owner,
                'isBroker' => $viewer !== null && $viewer->canBroker(),
                'offersCount' => $view['count'],
                'offers' => $view['offers'],
                'confirmations' => $view['confirmations'],
                'offerOptions' => $viewer !== null && ! $owner && $request->acceptsOffers() && $requests->mayOffer($viewer) ? $offers->optionsFor($viewer, $request) : null,
                'suppliers' => $viewer !== null && ! $owner && $request->acceptsOffers() && $requests->mayOffer($viewer) ? $offers->suppliersFor($viewer) : [],
                'canReopen' => $owner && $request->canReopen(),
                'closedReason' => $request->closed_reason,
                'budgetMin' => (float) $request->budget_min,
                'budgetMax' => (float) $request->budget_max,
                'holdHours' => RequestRules::selectionHoldHours(),
                'acceptsOffers' => $request->acceptsOffers(),
                'canOffer' => $viewer !== null && ! $owner && $request->acceptsOffers() && $requests->mayOffer($viewer),
                'canEdit' => $owner && $request->acceptsOffers(),
                'canCancel' => $owner && in_array($request->effectiveStatus(), [...RequestStatus::live(), RequestStatus::OfferSelected->value], true),
                'canRenew' => $owner && $request->effectiveStatus() === RequestStatus::Expired->value && $request->renewed_count < RequestRules::maxRenewals(),
            ],
        ]);
    }

    public function productDetail(Request $request, string $productId, BrokerPricingService $pricing, ProductViewService $views): Response|RedirectResponse
    {
        $requested = $request->integer('brokerListingId');
        $id = (int) $productId;
        $product = Catalog::products()
            ->with(['images', 'details'])
            ->find($id);

        // A product taken down for good is gone (410); one that never was, or is not for sale, is not found (404).
        if ($product === null) {
            abort(Product::query()->whereKey($id)->where('visibility', 'public')->whereNotNull('archived_at')->exists() ? 410 : 404);
        }

        // One address per product: its number plus its current name. Old links and renamed products arrive here
        // from any other form and are moved once, permanently.
        $path = ProductSeo::path($product);

        if ($request->getPathInfo() !== $path) {
            $query = $request->getQueryString();

            return redirect($path.($query !== null && $query !== '' ? '?'.$query : ''), 301);
        }

        $views->record($request, $product);

        $reviews = app(ReviewService::class);
        $reviewSort = array_key_exists((string) $request->query('reviews_sort'), ReviewService::SORTS) ? (string) $request->query('reviews_sort') : 'newest';
        $reviewStars = in_array($request->integer('reviews_stars'), [1, 2, 3, 4, 5], true) ? $request->integer('reviews_stars') : null;
        $reviewPage = $reviews->page($product, $reviewSort, $reviewStars, $request->integer('reviews_page', 1));
        $reviewSummary = $reviews->summary($product);
        $myReview = $request->user() instanceof User
            ? ProductReview::query()->where('user_id', $request->user()->id)->where('product_id', $product->id)->latest('id')->first()
            : null;

        // A trader's listing is the trader's own page: it is bought from that
        // trader or not at all. If the link's listing can no longer be bought,
        // say so; never move the customer to another trader.
        $listing = null;
        $unavailable = false;

        if ($requested > 0) {
            $listing = BrokerListing::query()
                ->where('product_id', $product->id)
                ->with(['broker:id,name,role,can_broker,suspended_at', 'broker.brokerProfile', 'application'])
                ->find($requested);
            $unavailable = ! $listing instanceof BrokerListing
                || ! $pricing->isListingSellable($listing, $product);
            $listing = $unavailable ? null : $listing;
        }

        $card = $listing instanceof BrokerListing ? BrokerOffers::card($product, $listing) : Catalog::card($product);

        // A trader's own link shows that trader's price, but it is the same product: the one address is the canonical.
        ProductSeo::describe(app(Seo::class), $product, $listing instanceof BrokerListing);

        // The buyable choices: each variant, or the product itself.
        $choices = $product->variants->isEmpty()
            ? collect([null])
            : $product->variants;

        $options = $choices->map(function (?ProductVariant $variant) use ($product, $listing, $pricing, $card): array {
            $free = $product->freeStock($variant);

            return [
                'variantId' => $variant?->id,
                'label' => $variant?->label(),
                'available' => $free,
                'stock' => Catalog::stockLabel($free),
                // Only the trader whose page this is. No other trader's price is shown here.
                'offers' => [[
                    'brokerListingId' => $listing?->id,
                    'sellerId' => $listing instanceof BrokerListing ? $listing->broker_id : $product->seller_id,
                    'shopHref' => $listing instanceof BrokerListing ? BrokerOffers::shopHref($listing) : "/suppliers/{$product->seller_id}",
                    'seller' => $card['seller'],
                    'sellerType' => $listing === null ? 'supplier' : 'broker',
                    'price' => (float) $pricing->unitPrice($product, $listing, $variant),
                ]],
            ];
        });

        $user = $request->user();

        // The same product from other shops, only when this one cannot be bought: a customer who wants a pen should
        // not leave because one shop has none. Matched by name, other sellers only, and only what is in stock.
        $sameProducts = Product::query()->inStock()->whereKey($product->id)->doesntExist()
            ? Offers::take(
                Product::query()->published()->inStock()->whereHas('primaryImage')
                    ->whereKeyNot($product->id)->where('seller_id', '!=', $product->seller_id)
                    ->whereRaw('lower(trim(name)) = lower(?)', [trim($product->name)]),
                'recommended',
                6,
            )
            : [];

        return Inertia::render('marketplace/product-detail', [
            'productId' => $productId,
            'selectedListingId' => $listing?->id,
            // The trader in the customer's link can no longer sell it; nothing is bought from anyone else here.
            'listingUnavailable' => $unavailable,
            'isWishlisted' => $user !== null && WishlistItem::query()
                ->where('user_id', $user->id)
                ->where('product_id', $product->id)
                ->exists(),
            'product' => [
                ...$card,
                'sellerId' => $product->seller_id,
                'description' => $product->description,
                // The shop's own short text; the page falls back to the start of the description.
                'shortDescription' => $product->short_description,
                'categoryId' => $product->category,
                'categoryName' => Catalog::categoryName($product->category),
                'subcategory' => $product->subcategory,
                'details' => Catalog::detailRows($product),
                'specifications' => Catalog::specificationRows($product),
                'images' => $product->images->values()->map(fn ($image, int $index): array => [
                    'url' => $image->url(),
                    'thumbnail' => $image->thumbnailUrl(),
                    // Describes the product the way a shopper would search for it; later photos say which view.
                    'alt' => ProductSeo::alt($product).($index > 0 ? ', view '.($index + 1) : ''),
                ])->all(),
                'options' => $options->values()->all(),
                'reviews' => $reviewPage->getCollection()->map(fn ($review): array => [
                    'id' => $review->id,
                    'author' => $review->user->name,
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'verified' => $review->isVerified(),
                    'createdAt' => $review->created_at?->toDateString(),
                ])->values()->all(),
                'reviewSummary' => $reviewSummary,
                'reviewPaging' => [
                    'page' => $reviewPage->currentPage(),
                    'hasMore' => $reviewPage->hasMorePages(),
                    'sort' => $reviewSort,
                    'stars' => $reviewStars,
                ],
                'myReview' => $myReview === null ? null : ['rating' => $myReview->rating, 'comment' => $myReview->comment, 'status' => $myReview->status],
                'canReview' => $user !== null && $reviews->eligibleOrder($user, $product) !== null,
            ],
            'sameProducts' => $sameProducts,
            'related' => Offers::take(
                Product::query()->published()->whereHas('primaryImage')->where('category', $product->category)->whereKeyNot($product->id)->whereNotIn('products.id', array_column($sameProducts, 'id')),
                'recommended',
                6,
            ),
        ]);
    }
}
