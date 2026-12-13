<?php

namespace App\Http\Controllers\Broker;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Http\Controllers\Controller;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\BrokerProfile;
use App\Models\Order;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Services\BrokerListingService;
use App\Services\BrokerPricingService;
use App\Services\RequestMatchingService;
use App\Support\Catalog;
use App\Support\SalesTrend;
use App\Support\ShopDirectory;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function __construct(
        private readonly BrokerPricingService $pricingService,
        private readonly BrokerListingService $listingService,
    ) {}

    public function dashboard(Request $request): Response
    {
        $broker = $request->user();
        abort_unless($broker instanceof User, 403);

        $applications = BrokerApplication::query()
            ->with(['seller:id,name,email,role,can_sell,suspended_at', 'seller.sellerProfile'])
            ->where('broker_id', $broker->id)
            ->latest()
            ->get();

        $approvedSellerIds = $applications
            ->where('status', BrokerApplicationStatus::Approved)
            ->pluck('seller_id')
            ->all();

        $applicationBySellerId = $applications->keyBy('seller_id');

        $openSuppliers = SellerProfile::query()
            ->open()
            ->with('user:id,name,email')
            ->where('is_accepting_brokers', true)
            ->orderBy('business_name')
            ->get()
            ->map(function (SellerProfile $profile) use ($applicationBySellerId): array {
                /** @var BrokerApplication|null $existing */
                $existing = $applicationBySellerId->get($profile->user_id);

                return [
                    'sellerId' => $profile->user_id,
                    'businessName' => $profile->business_name,
                    'sellerName' => $profile->user->name,
                    'category' => $profile->category,
                    'location' => $profile->location,
                    'description' => $profile->description,
                    'pricingModel' => $profile->broker_pricing_model->value,
                    'defaultCommissionRate' => $profile->default_commission_rate,
                    'maxMarkupPercent' => $profile->max_markup_percent,
                    'minOrderValue' => $profile->min_order_value,
                    'applicationStatus' => $existing?->status->value,
                ];
            })
            ->values()
            ->all();

        // One grouped count for every product's broker positions, and this broker's own listings.
        $positions = $approvedSellerIds === [] ? collect() : BrokerListing::query()
            ->whereIn('seller_id', $approvedSellerIds)
            ->whereIn('status', BrokerListingStatus::holdingPosition())
            ->selectRaw('product_id, COUNT(*) as used')
            ->groupBy('product_id')
            ->pluck('used', 'product_id');
        $mine = BrokerListing::query()->where('broker_id', $broker->id)->pluck('status', 'product_id');

        $availableProducts = $approvedSellerIds === []
            ? []
            : Product::query()
                ->with('seller:id,name,role,can_sell,suspended_at')
                ->whereIn('seller_id', $approvedSellerIds)
                ->published()
                ->where('is_resellable', true)
                ->latest()
                ->get()
                ->map(function (Product $product) use ($applicationBySellerId, $positions, $mine): array {
                    /** @var BrokerApplication|null $app */
                    $app = $applicationBySellerId->get($product->seller_id);

                    $terms = $this->listingService->preview($product, $app);
                    $limit = $this->listingService->limitFor($product);
                    $used = (int) ($positions[$product->id] ?? 0);

                    return [
                        'earningModel' => $terms['model'],
                        'earningPercent' => $terms['percent'],
                        'earningPerUnit' => $terms['earningPerUnit'],
                        'maxEarningPerUnit' => $terms['maxEarningPerUnit'],
                        'positionsLimit' => $limit,
                        'positionsOpen' => max(0, $limit - $used),
                        'requiresApproval' => $product->broker_requires_approval,
                        'myListingStatus' => ($mine[$product->id] ?? null) instanceof BrokerListingStatus ? $mine[$product->id]->value : ($mine[$product->id] ?? null),
                        'id' => $product->id,
                        'sellerId' => $product->seller_id,
                        'sellerName' => $product->seller->name,
                        'name' => $product->name,
                        'description' => $product->description,
                        'basePrice' => $product->price,
                        'pricingModel' => $app?->pricing_model->value ?? 'commission',
                        'commissionRate' => $app->commission_rate ?? '0.00',
                        'maxMarkupPercent' => $app !== null
                            ? number_format($this->pricingService->effectiveMaxMarkup($app, $product), 2, '.', '')
                            : '0.00',
                    ];
                })
                ->values()
                ->all();

        $listings = BrokerListing::query()
            ->with(['product:id,name,price,status,broker_earning_model,broker_earning_percent', 'application', 'seller:id,name,role,can_sell,suspended_at'])
            ->where('broker_id', $broker->id)
            ->latest()
            ->get()
            ->map(fn (BrokerListing $listing): array => [
                'id' => $listing->id,
                'productId' => $listing->product_id,
                'productName' => $listing->product->name,
                'sellerName' => $listing->seller->name,
                'basePrice' => $listing->product->price,
                'markupPercent' => $listing->markup_percent,
                'listingPrice' => $listing->listing_price,
                'earningModel' => $listing->earning_model,
                'commissionPercent' => $listing->commission_percent,
                // The supplier changed the earning terms: accept them to keep selling.
                'needsAcceptance' => in_array($listing->status, BrokerListingStatus::live(), true)
                    && $this->pricingService->termsNeedAcceptance($listing, $listing->product),
                'status' => $listing->status->value,
            ])
            ->values()
            ->all();

        $orders = Order::query()
            ->with(['product:id,name', 'seller:id,name,role,can_sell,suspended_at', 'buyer:id,name'])
            ->where('broker_id', $broker->id)
            ->latest()
            ->get()
            ->map(fn (Order $order): array => [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'productName' => $order->product_name ?? $order->product->name,
                'sellerName' => $order->seller->name,
                'buyerName' => $order->buyer->name,
                'quantity' => $order->quantity,
                'grossAmount' => $order->gross_amount,
                'brokerEarningAmount' => $order->broker_earning_amount,
                'currency' => $order->currency,
                'status' => $order->status->value,
                'paymentStatus' => $order->payment_status->value,
                'createdAt' => $order->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        $formattedApplications = $applications->map(fn (BrokerApplication $app): array => [
            'id' => $app->id,
            'sellerId' => $app->seller_id,
            'sellerName' => $app->seller->name,
            'businessName' => $app->seller->sellerProfile->business_name ?? $app->seller->name,
            'status' => $app->status->value,
            'pricingModel' => $app->pricing_model?->value,
            'commissionRate' => $app->commission_rate,
            'maxMarkupPercent' => $app->max_markup_percent,
            'pitchNote' => $app->pitch_note,
            'reviewNote' => $app->review_note,
            'createdAt' => $app->created_at?->toDateString(),
        ])->values()->all();

        // Shops a broker can work with: open to brokers, verified and best
        // rated first, as on the shops page.
        $discoverShops = ShopDirectory::query()
            ->where('seller_profiles.is_accepting_brokers', true)
            ->orderByDesc('is_verified')
            ->orderByRaw('rating_avg IS NULL')
            ->orderByDesc('rating_avg')
            ->orderByDesc('products_count')
            ->limit(4)
            ->get()
            ->map(fn (SellerProfile $profile): array => ShopDirectory::card($profile))
            ->values()
            ->all();

        return Inertia::render('broker/dashboard', [
            'brokerName' => $broker->name,
            'shop' => (function () use ($broker): array {
                $profile = BrokerProfile::forBroker($broker);

                return [
                    'name' => $profile->display_name,
                    'description' => $profile->bio,
                    'slug' => $profile->slug,
                    'url' => $profile->url(),
                    'logo' => $profile->logoUrl(),
                    'cover' => $profile->coverUrl(),
                ];
            })(),
            'discoverShops' => $discoverShops,
            'brokerEmail' => $broker->email,
            'earningsTrend' => SalesTrend::lastTwoWeeks(
                Order::query()->where('broker_id', $broker->id),
                'broker_earning_amount',
            ),
            'platformMarkupCap' => $this->pricingService->platformMarkupCap(),
            'openSuppliers' => $openSuppliers,
            'applications' => $formattedApplications,
            'availableProducts' => $availableProducts,
            'listings' => $listings,
            'orders' => $orders,
            // Open buyer requests that match what this broker resells or may resell.
            'requests' => app(RequestMatchingService::class)->relevantRequests($broker)
                ->with(['buyer:id,name', 'images'])
                ->withOfferCount()
                ->latest()
                ->limit(50)
                ->get()
                ->map(fn (SourcingRequest $item): array => Catalog::request($item))
                ->all(),
        ]);
    }
}
