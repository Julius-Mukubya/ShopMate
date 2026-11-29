<?php

namespace App\Http\Controllers;

use App\Enums\BrokerListingStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\RequestOffer;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Models\WishlistItem;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MarketplacePagesController extends Controller
{
    private const CATEGORY_IDS = [
        'skincare',
        'home-living',
        'gadget',
        'groceries',
        'baby-kids',
        'hobbies',
        'pet-supplies',
        'fashion',
        'sports-fitness',
        'automotive',
        'books-stationery',
        'health-wellness',
        'tools-hardware',
        'agri-farm',
        'jewelry-watches',
        'office-business',
    ];

    public function helpCenter(): Response
    {
        return Inertia::render('marketplace/help');
    }

    public function categoriesAll(): Response
    {
        return Inertia::render('marketplace/categories');
    }

    public function categoryIndex(): Response
    {
        return $this->renderCategory('skincare');
    }

    public function category(string $category): Response
    {
        abort_unless(in_array($category, self::CATEGORY_IDS, true), 404);

        return $this->renderCategory($category);
    }

    public function suppliers(): Response
    {
        $dbSuppliers = SellerProfile::query()
            ->with('user:id,name')
            ->where('is_accepting_brokers', true)
            ->orderBy('business_name')
            ->get()
            ->map(fn (SellerProfile $profile): array => [
                'id' => $profile->user_id,
                'name' => $profile->business_name,
                'category' => $profile->category ?? 'general',
                'location' => $profile->location ?? 'Kampala, Uganda',
                'description' => $profile->description ?? 'Verified marketplace supplier accepting broker applications.',
                'commissionRate' => (float) $profile->default_commission_rate,
                'maxMarkupPercent' => (float) $profile->max_markup_percent,
                'pricingModel' => $profile->broker_pricing_model->value,
                'minOrderValue' => number_format((float) $profile->min_order_value),
                'isVerified' => $profile->is_verified,
            ])
            ->values()
            ->all();

        return Inertia::render('marketplace/suppliers', [
            'dbSuppliers' => $dbSuppliers,
        ]);
    }

    public function supplierDetail(Request $request, int $supplierId): Response
    {
        $profile = SellerProfile::query()
            ->with('user:id,name')
            ->where('user_id', $supplierId)
            ->first();

        if ($profile !== null) {
            $user = $request->user();
            $applicationStatus = null;

            if ($user !== null && in_array($user->role, [UserRole::Broker, UserRole::Customer], true)) {
                $applicationStatus = BrokerApplication::query()
                    ->where('broker_id', $user->id)
                    ->where('seller_id', $profile->user_id)
                    ->value('status');
            }

            return Inertia::render('marketplace/supplier-detail', [
                'supplierId' => $supplierId,
                'dbSupplier' => [
                    'sellerId' => $profile->user_id,
                    'name' => $profile->business_name,
                    'category' => $profile->category ?? 'general',
                    'location' => $profile->location ?? 'Kampala, Uganda',
                    'description' => $profile->description ?? 'Verified marketplace supplier.',
                    'isAcceptingBrokers' => $profile->is_accepting_brokers,
                    'pricingModel' => $profile->broker_pricing_model->value,
                    'commissionRate' => (float) $profile->default_commission_rate,
                    'maxMarkupPercent' => (float) $profile->max_markup_percent,
                    'minOrderValue' => number_format((float) $profile->min_order_value),
                    'isVerified' => $profile->is_verified,
                    'applicationStatus' => $applicationStatus,
                ],
            ]);
        }

        abort_unless($supplierId >= 1 && $supplierId <= 6, 404);

        return Inertia::render('marketplace/supplier-detail', [
            'supplierId' => $supplierId,
        ]);
    }

    public function products(): Response
    {
        $dbProducts = Product::query()
            ->with(['seller:id,name', 'seller.sellerProfile:id,user_id,business_name,category,is_verified'])
            ->where('status', ProductStatus::Approved)
            ->latest()
            ->get()
            ->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'description' => $product->description,
                'price' => number_format((float) $product->price),
                'rawPrice' => (float) $product->price,
                'seller' => $product->seller->sellerProfile?->business_name ?? $product->seller->name,
                'categoryId' => $product->seller->sellerProfile?->category ?? 'general',
                'isVerified' => $product->seller->sellerProfile?->is_verified ?? true,
            ])
            ->values()
            ->all();

        return Inertia::render('marketplace/products', [
            'dbProducts' => $dbProducts,
        ]);
    }

    public function requests(): Response
    {
        $dbRequests = SourcingRequest::query()
            ->with('buyer:id,name')
            ->withCount('offers')
            ->latest()
            ->get()
            ->map(fn (SourcingRequest $item): array => [
                'id' => $item->id,
                'title' => $item->title,
                'category' => $item->category,
                'description' => $item->description,
                'quantity' => $item->quantity,
                'budgetMin' => number_format((float) $item->budget_min),
                'budgetMax' => number_format((float) $item->budget_max),
                'status' => $item->status,
                'buyerName' => $item->buyer->name,
                'offersCount' => $item->offers_count,
                'createdAt' => $item->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        return Inertia::render('marketplace/requests', [
            'dbRequests' => $dbRequests,
        ]);
    }

    public function requestDetail(Request $request, int $requestId): Response
    {
        $sourcingRequest = SourcingRequest::query()
            ->with(['buyer:id,name', 'offers.user:id,name'])
            ->find($requestId);

        if ($sourcingRequest !== null) {
            return Inertia::render('marketplace/request-detail', [
                'requestId' => $requestId,
                'dbRequest' => [
                    'id' => $sourcingRequest->id,
                    'buyerId' => $sourcingRequest->buyer_id,
                    'buyerName' => $sourcingRequest->buyer->name,
                    'title' => $sourcingRequest->title,
                    'category' => $sourcingRequest->category,
                    'description' => $sourcingRequest->description,
                    'quantity' => $sourcingRequest->quantity,
                    'budgetMin' => number_format((float) $sourcingRequest->budget_min),
                    'budgetMax' => number_format((float) $sourcingRequest->budget_max),
                    'status' => $sourcingRequest->status,
                    'createdAt' => $sourcingRequest->created_at?->toDateString(),
                    'offers' => $sourcingRequest->offers->map(fn (RequestOffer $offer): array => [
                        'id' => $offer->id,
                        'sellerName' => $offer->user->name,
                        'offererType' => $offer->offerer_type,
                        'unitPrice' => number_format((float) $offer->unit_price),
                        'deliveryEstimate' => $offer->delivery_estimate,
                        'notes' => $offer->notes,
                        'status' => $offer->status,
                    ])->values()->all(),
                ],
            ]);
        }

        abort_unless($requestId >= 1 && $requestId <= 4, 404);

        return Inertia::render('marketplace/request-detail', [
            'requestId' => $requestId,
        ]);
    }

    public function productDetail(Request $request, int $productId): Response
    {
        $product = Product::query()
            ->with([
                'seller:id,name',
                'seller.sellerProfile:id,user_id,business_name,is_verified',
                'reviews.user:id,name',
                'brokerListings' => fn ($query) => $query
                    ->where('status', BrokerListingStatus::Active)
                    ->with('broker:id,name'),
            ])
            ->where('status', ProductStatus::Approved)
            ->find($productId);

        if ($product !== null) {
            $sellerName = $product->seller->sellerProfile?->business_name ?? $product->seller->name;
            $offers = [
                [
                    'id' => 'seller-'.$product->id,
                    'brokerListingId' => null,
                    'seller' => $sellerName,
                    'sellerType' => 'supplier',
                    'price' => number_format((float) $product->price),
                    'rawPrice' => (float) $product->price,
                    'isVerified' => $product->seller->sellerProfile?->is_verified ?? true,
                    'fulfilledBy' => $sellerName,
                ],
            ];

            /** @var BrokerListing $listing */
            foreach ($product->brokerListings as $listing) {
                $offers[] = [
                    'id' => 'broker-'.$listing->id,
                    'brokerListingId' => $listing->id,
                    'seller' => $listing->broker->name,
                    'sellerType' => 'broker',
                    'price' => number_format((float) $listing->listing_price),
                    'rawPrice' => (float) $listing->listing_price,
                    'isVerified' => true,
                    'fulfilledBy' => $sellerName,
                ];
            }

            $user = $request->user();
            $isWishlisted = $user !== null && WishlistItem::query()
                ->where('user_id', $user->id)
                ->where('product_id', $product->id)
                ->exists();

            return Inertia::render('marketplace/product-detail', [
                'productId' => $productId,
                'isWishlisted' => $isWishlisted,
                'dbProduct' => [
                    'id' => $product->id,
                    'sellerId' => $product->seller_id,
                    'name' => $product->name,
                    'description' => $product->description,
                    'price' => number_format((float) $product->price),
                    'sellerName' => $sellerName,
                    'offers' => $offers,
                    'reviews' => $product->reviews->map(fn ($review): array => [
                        'id' => $review->id,
                        'author' => $review->user->name,
                        'rating' => $review->rating,
                        'comment' => $review->comment,
                        'createdAt' => $review->created_at?->toDateString(),
                    ])->values()->all(),
                ],
            ]);
        }

        return Inertia::render('marketplace/product-detail', [
            'productId' => $productId,
        ]);
    }

    private function renderCategory(string $category): Response
    {
        $dbProducts = Product::query()
            ->with(['seller:id,name', 'seller.sellerProfile:id,user_id,business_name,is_verified'])
            ->where('status', ProductStatus::Approved)
            ->where('category', $category)
            ->latest()
            ->get()
            ->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'description' => $product->description,
                'price' => number_format((float) $product->price),
                'seller' => $product->seller->sellerProfile?->business_name ?? $product->seller->name,
                'isVerified' => $product->seller->sellerProfile?->is_verified ?? true,
            ])
            ->values()
            ->all();

        return Inertia::render('marketplace/category', [
            'categoryId' => $category,
            'dbProducts' => $dbProducts,
        ]);
    }
}
