<?php

use App\Http\Controllers\AccountDashboardController;
use App\Http\Controllers\Admin\BiController;
use App\Http\Controllers\Admin\CentreController;
use App\Http\Controllers\Admin\HomepageController;
use App\Http\Controllers\Admin\LiveController;
use App\Http\Controllers\Admin\OperationsModerationController;
use App\Http\Controllers\Admin\PayoutController as AdminPayoutController;
use App\Http\Controllers\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\Admin\SupplierApplicationController as AdminSupplierApplicationController;
use App\Http\Controllers\Admin\SupportCaseController as AdminSupportCaseController;
use App\Http\Controllers\Admin\UserAccessController;
use App\Http\Controllers\Admin\WorkspaceController;
use App\Http\Controllers\Analytics\CollectController;
use App\Http\Controllers\Api\V1Controller;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\Auth\PhoneAuthController;
use App\Http\Controllers\Auth\PhoneNumberController;
use App\Http\Controllers\Broker\ApplicationController as BrokerApplicationController;
use App\Http\Controllers\Broker\ListingController as BrokerListingController;
use App\Http\Controllers\Broker\ShopController as BrokerShopController;
use App\Http\Controllers\Broker\WorkspaceController as BrokerWorkspaceController;
use App\Http\Controllers\BrokerEntryController;
use App\Http\Controllers\BrokerStorefrontController;
use App\Http\Controllers\CampaignController;
use App\Http\Controllers\CartCheckoutController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CaseAttachmentController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DeviceLocationController;
use App\Http\Controllers\FlutterwaveController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\LocationController;
use App\Http\Controllers\MarketplacePagesController;
use App\Http\Controllers\MessagesController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OrderDetailController;
use App\Http\Controllers\OrderHistoryController;
use App\Http\Controllers\PayoutController;
use App\Http\Controllers\PrivateMediaController;
use App\Http\Controllers\ProductCatalogController;
use App\Http\Controllers\ProductReviewController;
use App\Http\Controllers\PushSubscriptionController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\RequestWorkspaceController;
use App\Http\Controllers\SearchSuggestionsController;
use App\Http\Controllers\Seller\BrokerApplicationController as SellerBrokerApplicationController;
use App\Http\Controllers\Seller\BrokerListingController as SellerBrokerListingController;
use App\Http\Controllers\Seller\BrokerSettingsController as SellerBrokerSettingsController;
use App\Http\Controllers\Seller\CampaignController as SellerCampaignController;
use App\Http\Controllers\Seller\CentreController as SellerCentreController;
use App\Http\Controllers\Seller\OrderController as SellerOrderController;
use App\Http\Controllers\Seller\ProductController;
use App\Http\Controllers\Seller\ProductImportController as SellerProductImportController;
use App\Http\Controllers\Seller\StoreSettingsController as SellerStoreSettingsController;
use App\Http\Controllers\SellerEntryController;
use App\Http\Controllers\SeoFilesController;
use App\Http\Controllers\ShopFollowController;
use App\Http\Controllers\SourcingRequestController;
use App\Http\Controllers\StoreMessageController;
use App\Http\Controllers\SupplierApplicationController;
use App\Http\Controllers\SupplierDocumentController;
use App\Http\Controllers\SupportCaseController;
use App\Http\Controllers\WishlistController;
use App\Support\AuthPage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;

Route::get('/', HomeController::class)->name('home');
// What search engines read: built from the live catalogue, never kept by hand.
Route::get('robots.txt', [SeoFilesController::class, 'robots'])->name('seo.robots');
Route::get('sitemap.xml', [SeoFilesController::class, 'index'])->name('seo.sitemap');
Route::get('sitemaps/pages.xml', [SeoFilesController::class, 'pages'])->name('seo.pages');
Route::get('sitemaps/categories.xml', [SeoFilesController::class, 'categories'])->name('seo.categories');
Route::get('sitemaps/products-{page}.xml', [SeoFilesController::class, 'products'])->whereNumber('page')->name('seo.products');
Route::get('feeds/google-merchant.xml', [SeoFilesController::class, 'feed'])->name('seo.feed');
Route::get('help', [MarketplacePagesController::class, 'helpCenter'])->name('help');
// Signing in first is part of applying; the sign-in page brings people back here.
Route::get('sell', SellerEntryController::class)->middleware('auth')->name('sell');
Route::get('sell/start', fn () => redirect()->route('sell'))->middleware('auth')->name('sell.start');
Route::get('brokers', [BrokerStorefrontController::class, 'index'])->name('brokers.index');
Route::get('brokers/{key}', [BrokerStorefrontController::class, 'show'])->name('brokers.show');
Route::get('become-broker', BrokerEntryController::class)->name('become-broker');
Route::get('become-broker/start', fn () => redirect()->route('become-broker'))->middleware('auth')->name('become-broker.start');
Route::post('become-broker', [BrokerEntryController::class, 'store'])->middleware(['auth', 'throttle:10,1'])->name('become-broker.apply');
Route::get('categories', [MarketplacePagesController::class, 'categoriesAll'])->name('categories.all');
Route::get('category', [MarketplacePagesController::class, 'categoryIndex'])->name('categories.index');
Route::get('category/{category}', [MarketplacePagesController::class, 'category'])
    ->where('category', '[a-z-]+')
    ->name('categories.show');
Route::get('category/{category}/{subcategory}', [MarketplacePagesController::class, 'subcategory'])
    ->where(['category' => '[a-z-]+', 'subcategory' => '[a-z0-9-]+'])
    ->name('categories.sub');
Route::get('suppliers', [MarketplacePagesController::class, 'suppliers'])->name('suppliers.index');
Route::get('suppliers/{supplierId}', [MarketplacePagesController::class, 'supplierDetail'])
    ->whereNumber('supplierId')
    ->name('suppliers.show');
Route::get('requests', [MarketplacePagesController::class, 'requests'])->name('requests.index');
Route::get('media/offer-images/{image}', [PrivateMediaController::class, 'offerImage'])->whereNumber('image')->name('media.offer-image');
Route::get('media/product-images/{image}', [PrivateMediaController::class, 'productImage'])->whereNumber('image')->name('media.product-image');
Route::get('requests/{requestId}', [MarketplacePagesController::class, 'requestDetail'])
    ->whereNumber('requestId')
    ->name('requests.show');
Route::get('deals/{campaign}', [CampaignController::class, 'show'])->whereNumber('campaign')->name('campaigns.show');
Route::get('recently-viewed', [MarketplacePagesController::class, 'viewed'])->name('catalog.viewed');
Route::get('also-viewed', [MarketplacePagesController::class, 'alsoViewed'])->name('catalog.also-viewed');
Route::get('products', [MarketplacePagesController::class, 'products'])->name('catalog.index');
Route::get('search/suggestions', SearchSuggestionsController::class)->middleware('throttle:90,1')->name('search.suggestions');
Route::get('product/{productId}', [MarketplacePagesController::class, 'productDetail'])
    ->where('productId', '[0-9]+(?:-[a-z0-9-]*)?')
    ->name('catalog.product.show');
Route::get('products/{slug}', [ProductCatalogController::class, 'show'])
    ->where('slug', '[a-z0-9-]+')
    ->name('products.show');

Route::get('cart', [CartController::class, 'index'])->name('cart.index');
Route::post('cart', [CartController::class, 'store'])->middleware('can.order')->block()->name('cart.store');
Route::patch('cart/{cartItem}', [CartController::class, 'update'])->middleware('can.order')->block()->name('cart.update');
Route::delete('cart/{cartItem}', [CartController::class, 'destroy'])->block()->name('cart.destroy');

Route::middleware(['auth'])->group(function () {
    Route::get('phone', [PhoneNumberController::class, 'edit'])->name('phone.edit');
    Route::post('phone', [PhoneNumberController::class, 'update'])->middleware('throttle:10,1')->name('phone.update');
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::patch('location', [LocationController::class, 'update'])->name('location.update');
    Route::get('account', AccountDashboardController::class)->name('account.index');
    Route::get('orders', OrderHistoryController::class)->name('orders.index');
    Route::get('orders/{order}', [OrderDetailController::class, 'show'])->whereNumber('order')->name('orders.show');
    Route::post('orders/{order}/cancel', [OrderDetailController::class, 'cancel'])->whereNumber('order')->middleware('throttle:10,1')->name('orders.cancel');
    Route::post('orders/{order}/returns', [OrderDetailController::class, 'requestReturn'])->whereNumber('order')->middleware('throttle:10,1')->name('orders.returns.store');
    Route::post('orders/{order}/disputes', [OrderDetailController::class, 'openDispute'])->whereNumber('order')->middleware('throttle:10,1')->name('orders.disputes.store');
    Route::post('disputes/{dispute}/evidence', [OrderDetailController::class, 'addEvidence'])->whereNumber('dispute')->middleware('throttle:30,1')->name('disputes.evidence.store');
    Route::get('messages', [MessagesController::class, 'index'])->name('messages.index');
    Route::get('messages/{conversation}', [MessagesController::class, 'index'])->whereNumber('conversation')->name('messages.show');
    Route::post('messages/{conversation}', [MessagesController::class, 'send'])->whereNumber('conversation')->middleware('throttle:60,1')->name('messages.send');
    Route::post('conversations', [MessagesController::class, 'start'])->middleware('throttle:20,1')->name('conversations.start');
    Route::get('reports', [ReportController::class, 'index'])->name('reports.index');
    Route::get('reports/{report}', [ReportController::class, 'show'])->whereNumber('report')->name('reports.show');
    Route::post('reports', [ReportController::class, 'store'])->middleware('throttle:20,1')->name('reports.store');
    Route::get('support', [SupportCaseController::class, 'index'])->name('support.index');
    Route::get('support/{supportCase}', [SupportCaseController::class, 'show'])->whereNumber('supportCase')->name('support.show');
    Route::post('support-cases/{supportCase}/replies', [SupportCaseController::class, 'reply'])->whereNumber('supportCase')->middleware('throttle:30,1')->name('support-cases.reply');
    Route::get('attachments/{attachment}', [CaseAttachmentController::class, 'show'])->whereNumber('attachment')->middleware('throttle:120,1')->name('attachments.show');
    Route::get('cart/checkout', [CartController::class, 'checkout'])->middleware('can.order')->name('cart.checkout');
    Route::get('wishlist', [WishlistController::class, 'index'])->name('wishlist.index');
    Route::post('wishlist/toggle', [WishlistController::class, 'toggle'])->name('wishlist.toggle');
    Route::delete('wishlist/{wishlistItem}', [WishlistController::class, 'destroy'])->name('wishlist.destroy');

    Route::middleware('capability:sell')->prefix('seller')->name('seller.')->group(function () {
        Route::get('dashboard', [ProductController::class, 'dashboard'])->name('dashboard');
        // Customer requests, offers and messages open inside the Supplier Centre, never in the shopping layout.
        Route::get('requests/{requestId}', [MarketplacePagesController::class, 'requestDetail'])->whereNumber('requestId')->defaults('workspace', 'seller')->name('requests.show');
        Route::get('messages/{conversation?}', [MessagesController::class, 'index'])->whereNumber('conversation')->defaults('workspace', 'seller')->name('messages.index');
        Route::get('products', [ProductController::class, 'index'])->name('products.index');
        Route::post('products', [ProductController::class, 'store'])->name('products.store');
        Route::get('products/import/template', [SellerProductImportController::class, 'template'])->name('products.import.template');
        Route::post('products/import', [SellerProductImportController::class, 'store'])->middleware('throttle:10,1')->name('products.import');
        Route::post('products/{product}/duplicate', [ProductController::class, 'duplicate'])->whereNumber('product')->name('products.duplicate');
        Route::get('products/create', [ProductController::class, 'create'])->name('products.create');
        Route::get('products/{product}/edit', [ProductController::class, 'edit'])->name('products.edit');
        Route::patch('products/{product}', [ProductController::class, 'update'])->name('products.update');
        Route::post('products/{product}/archive', [ProductController::class, 'archive'])->name('products.archive');
        Route::post('products/{product}/restore', [ProductController::class, 'restore'])->name('products.restore');
        Route::get('campaigns', [SellerCampaignController::class, 'index'])->name('campaigns.index');
        Route::post('campaigns', [SellerCampaignController::class, 'store'])->name('campaigns.store');
        Route::patch('campaigns/{campaign}', [SellerCampaignController::class, 'update'])->name('campaigns.update');
        Route::delete('campaigns/{campaign}', [SellerCampaignController::class, 'destroy'])->name('campaigns.destroy');
        Route::patch('broker-settings', [SellerBrokerSettingsController::class, 'update'])->name('broker-settings.update');
        Route::post('brokers/{application}/approve', [SellerBrokerApplicationController::class, 'approve'])->name('brokers.approve');
        Route::post('brokers/{application}/reject', [SellerBrokerApplicationController::class, 'reject'])->name('brokers.reject');
        Route::post('brokers/{application}/revoke', [SellerBrokerApplicationController::class, 'revoke'])->name('brokers.revoke');
        Route::post('broker-listings/{listing}/approve', [SellerBrokerListingController::class, 'approve'])->name('broker-listings.approve');
        Route::post('broker-listings/{listing}/decline', [SellerBrokerListingController::class, 'decline'])->name('broker-listings.decline');
        Route::post('broker-listings/{listing}/end', [SellerBrokerListingController::class, 'end'])->name('broker-listings.end');
        Route::patch('orders/{order}', [SellerOrderController::class, 'update'])->name('orders.update');
        Route::post('orders/{order}/cancel', [SellerOrderController::class, 'cancel'])->whereNumber('order')->middleware('throttle:30,1')->name('orders.cancel');
        Route::post('orders/{order}/return-confirmed', [SellerOrderController::class, 'returnConfirmed'])->whereNumber('order')->middleware('throttle:30,1')->name('orders.return-confirmed');
        Route::post('orders/{order}/cash-collected', [SellerOrderController::class, 'cashCollected'])->whereNumber('order')->middleware('throttle:30,1')->name('orders.cash-collected');
        Route::post('returns/{return}/decide', [SellerOrderController::class, 'decideReturn'])->whereNumber('return')->name('returns.decide');
        Route::prefix('centre')->name('centre.')->group(function () {
            Route::get('orders', [SellerCentreController::class, 'orders'])->name('orders');
            Route::get('broker-products', [SellerCentreController::class, 'brokerProducts'])->name('broker-products');
            Route::get('inventory', [SellerCentreController::class, 'inventory'])->name('inventory');
            Route::post('inventory/{product}/adjust', [SellerCentreController::class, 'adjust'])->middleware('throttle:60,1')->name('inventory.adjust');
            Route::get('finances', [SellerCentreController::class, 'finances'])->name('finances');
            Route::get('analytics', [SellerCentreController::class, 'analytics'])->name('analytics');
            Route::get('requests', [SellerCentreController::class, 'requests'])->name('requests');
            Route::get('notifications', [SellerCentreController::class, 'notifications'])->name('notifications');
            Route::get('conversations', [SellerCentreController::class, 'conversations'])->name('conversations');
            Route::get('reviews', [SellerCentreController::class, 'reviews'])->name('reviews');
        });
        Route::patch('store-settings', [SellerStoreSettingsController::class, 'update'])->name('store-settings.update');
        Route::post('store-logo', [SellerStoreSettingsController::class, 'logo'])->name('store-logo.update');
    });

    Route::post('brokers/{key}/reviews', [BrokerStorefrontController::class, 'review'])->middleware('throttle:10,1')->name('brokers.reviews.store');
    Route::post('broker/applications', [BrokerApplicationController::class, 'store'])->name('broker.applications.store');

    Route::middleware('capability:broker')->prefix('broker')->name('broker.')->group(function () {
        Route::get('dashboard', [BrokerWorkspaceController::class, 'dashboard'])->name('dashboard');
        Route::get('requests/{requestId}', [MarketplacePagesController::class, 'requestDetail'])->whereNumber('requestId')->defaults('workspace', 'broker')->name('requests.show');
        Route::get('messages/{conversation?}', [MessagesController::class, 'index'])->whereNumber('conversation')->defaults('workspace', 'broker')->name('messages.index');
        Route::post('shop', [BrokerShopController::class, 'update'])->name('shop.update');
        Route::post('listings', [BrokerListingController::class, 'store'])->name('listings.store');
        Route::patch('listings/{listing}', [BrokerListingController::class, 'update'])->name('listings.update');
        Route::post('listings/{listing}/accept', [BrokerListingController::class, 'accept'])->name('listings.accept');
        Route::post('listings/{listing}/end', [BrokerListingController::class, 'end'])->name('listings.end');
    });

    Route::get('checkout', [CartCheckoutController::class, 'show'])->middleware('can.order')->name('checkout.show');
    Route::get('checkout/confirmation/{group}', [CartCheckoutController::class, 'confirmation'])->whereNumber('group')->name('checkout.confirmation');
    Route::post('checkout/coupon', [CartCheckoutController::class, 'coupon'])->middleware(['can.order', 'throttle:30,1'])->name('checkout.coupon');
    Route::post('checkout', [CartCheckoutController::class, 'store'])->middleware(['can.order', 'throttle:20,1'])->name('checkout.store');
    Route::post('orders/checkout', [CheckoutController::class, 'store'])->middleware('can.order')->name('orders.checkout');
    Route::get('payments/flutterwave/callback', [FlutterwaveController::class, 'callback'])->name('payments.flutterwave.callback');
    Route::get('requests/new', [SourcingRequestController::class, 'create'])->name('requests.create');
    Route::post('requests', [SourcingRequestController::class, 'store'])->middleware('throttle:20,1')->name('requests.store');
    Route::get('requests/{sourcingRequest}/edit', [SourcingRequestController::class, 'edit'])->whereNumber('sourcingRequest')->name('requests.edit');
    Route::put('requests/{sourcingRequest}', [SourcingRequestController::class, 'update'])->whereNumber('sourcingRequest')->middleware('throttle:20,1')->name('requests.update');
    Route::post('requests/{sourcingRequest}/cancel', [SourcingRequestController::class, 'cancel'])->whereNumber('sourcingRequest')->middleware('throttle:20,1')->name('requests.cancel');
    Route::post('requests/{sourcingRequest}/renew', [SourcingRequestController::class, 'renew'])->whereNumber('sourcingRequest')->middleware('throttle:20,1')->name('requests.renew');
    Route::post('requests/{sourcingRequest}/offers', [SourcingRequestController::class, 'storeOffer'])->whereNumber('sourcingRequest')->middleware('throttle:30,1')->name('requests.offers.store');
    Route::put('requests/{sourcingRequest}/offers/{offer}', [SourcingRequestController::class, 'updateOffer'])->name('requests.offers.update');
    Route::post('requests/{sourcingRequest}/offers/{offer}/reconfirm', [SourcingRequestController::class, 'reconfirmOffer'])->name('requests.offers.reconfirm');
    Route::post('requests/{sourcingRequest}/offers/{offer}/withdraw', [SourcingRequestController::class, 'withdrawOffer'])->name('requests.offers.withdraw');
    Route::post('requests/{sourcingRequest}/offers/{offer}/supplier-confirm', [SourcingRequestController::class, 'confirmOffer'])->middleware('throttle:30,1')->name('requests.offers.confirm');
    Route::post('requests/{sourcingRequest}/offers/{offer}/supplier-decline', [SourcingRequestController::class, 'declineOffer'])->middleware('throttle:30,1')->name('requests.offers.decline');
    Route::post('requests/{sourcingRequest}/offers/{offer}/select', [SourcingRequestController::class, 'selectOffer'])->middleware(['can.order', 'throttle:30,1'])->name('requests.offers.select');
    Route::post('requests/{sourcingRequest}/offers/{offer}/release', [SourcingRequestController::class, 'releaseOffer'])->middleware('throttle:30,1')->name('requests.offers.release');
    Route::post('requests/{sourcingRequest}/offers/{offer}/confirm-stock', [SourcingRequestController::class, 'confirmStock'])->middleware('throttle:30,1')->name('requests.offers.confirm-stock');
    Route::post('requests/{sourcingRequest}/reopen', [SourcingRequestController::class, 'reopen'])->whereNumber('sourcingRequest')->middleware('throttle:20,1')->name('requests.reopen');
    Route::get('my/requests', [RequestWorkspaceController::class, 'mine'])->name('requests.mine');
    Route::get('requests-workspace', [RequestWorkspaceController::class, 'trader'])->name('requests.workspace');
    Route::get('requests/{sourcingRequest}/offer-options', [SourcingRequestController::class, 'offerOptions'])->whereNumber('sourcingRequest')->name('requests.offer-options');
    Route::post('request-products/{product}/publish', [SourcingRequestController::class, 'publishProduct'])->whereNumber('product')->middleware('throttle:20,1')->name('request-products.publish');
    Route::post('products/{product}/reviews', [ProductReviewController::class, 'store'])->name('products.reviews.store');
    Route::post('messages', [StoreMessageController::class, 'store'])->name('messages.store');
    Route::post('shops/{sellerId}/follow', [ShopFollowController::class, 'toggle'])->whereNumber('sellerId')->name('shops.follow');
    Route::post('support-cases', [SupportCaseController::class, 'store'])->name('support-cases.store');

    Route::prefix('sell/application')->name('sell.')->group(function () {
        Route::post('steps/{step}', [SupplierApplicationController::class, 'step'])->whereIn('step', [1, 2, 3])->name('application.step');
        Route::post('submit', [SupplierApplicationController::class, 'submit'])->name('application.submit');
        Route::post('restart', [SupplierApplicationController::class, 'restart'])->name('application.restart');
        Route::post('documents', [SupplierDocumentController::class, 'store'])->middleware('throttle:40,1')->name('documents.store');
        Route::get('documents/{document}', [SupplierDocumentController::class, 'show'])->whereNumber('document')->name('documents.show');
        Route::delete('documents/{document}', [SupplierDocumentController::class, 'destroy'])->whereNumber('document')->name('documents.destroy');
    });

    Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::inertia('notifications/history', 'notifications/history')->name('notifications.history');
    Route::get('notifications/feed', [NotificationController::class, 'feed'])->name('notifications.feed');
    Route::get('push/subscriptions', [PushSubscriptionController::class, 'index'])->name('push.index');
    Route::post('push/subscriptions', [PushSubscriptionController::class, 'store'])->middleware('throttle:20,1')->name('push.store');
    Route::post('push/subscriptions/check', [PushSubscriptionController::class, 'check'])->middleware('throttle:60,1')->name('push.check');
    Route::delete('push/subscriptions', [PushSubscriptionController::class, 'destroyByEndpoint'])->name('push.destroy-endpoint');
    Route::delete('push/subscriptions/{id}', [PushSubscriptionController::class, 'destroy'])->whereNumber('id')->name('push.destroy');
    Route::post('push/test', [PushSubscriptionController::class, 'test'])->middleware('throttle:5,1')->name('push.test');
    Route::post('notifications/read', [NotificationController::class, 'read'])->name('notifications.read');
    Route::post('notifications/{notification}/read', [NotificationController::class, 'readOne'])->name('notifications.read-one');
    Route::middleware('role:seller,broker')->post('payouts', [PayoutController::class, 'store'])->name('payouts.store');

    Route::prefix('admin')->name('admin.')->group(function () {
        Route::middleware('role:superadmin')->group(function () {
            Route::get('dashboard', [WorkspaceController::class, 'superadmin'])->name('dashboard');
            Route::patch('settings', [AdminSettingsController::class, 'update'])->name('settings.update');
            Route::patch('settings/documents', [AdminSupplierApplicationController::class, 'updateDocuments'])->name('settings.documents.update');
            Route::post('users/{user}/selling', [UserAccessController::class, 'selling'])->name('users.selling');
            Route::post('users/{user}/broker', [UserAccessController::class, 'broker'])->name('users.broker');
            Route::post('users/{user}/role', [UserAccessController::class, 'role'])->name('users.role');
            Route::post('users/{user}/suspend', [UserAccessController::class, 'suspend'])->name('users.suspend');

            // Aire BI: Super Admin only. Read-only over business data; it writes only its own analytics tables.
            Route::prefix('bi')->name('bi.')->group(function () {
                Route::middleware('throttle:90,1')->group(function () {
                    Route::get('catalogue', [BiController::class, 'catalogue'])->name('catalogue');
                    Route::get('module/{module}', [BiController::class, 'module'])->where('module', '[a-z]+')->name('module');
                    Route::get('options/{type}', [BiController::class, 'options'])->where('type', '[a-z_]+')->name('options');
                });
                Route::middleware('throttle:20,1')->group(function () {
                    Route::post('insights/generate', [BiController::class, 'generateInsights'])->name('insights.generate');
                    Route::post('insights/{insight}', [BiController::class, 'reviewInsight'])->whereNumber('insight')->name('insights.review');
                    Route::post('spend', [BiController::class, 'storeSpend'])->name('spend.store');
                    Route::delete('spend/{spend}', [BiController::class, 'destroySpend'])->whereNumber('spend')->name('spend.destroy');
                    Route::put('settings', [BiController::class, 'saveSettings'])->name('settings.save');
                });
                Route::post('exports', [BiController::class, 'queueExport'])->middleware('throttle:10,1')->name('exports.queue');
                Route::get('exports/{export}', [BiController::class, 'download'])->whereNumber('export')->middleware('throttle:30,1')->name('exports.download');
            });
        });

        Route::middleware('role:superadmin,operations')->prefix('supplier-applications')->name('supplier-applications.')->group(function () {
            Route::get('{application}', [AdminSupplierApplicationController::class, 'show'])->whereNumber('application')->name('show');
            Route::get('{application}/documents/{document}', [AdminSupplierApplicationController::class, 'document'])->whereNumber(['application', 'document'])->name('documents.show');
            Route::post('{application}/approve', [AdminSupplierApplicationController::class, 'approve'])->whereNumber('application')->name('approve');
            Route::post('{application}/reject', [AdminSupplierApplicationController::class, 'reject'])->whereNumber('application')->name('reject');
            Route::post('{application}/request-changes', [AdminSupplierApplicationController::class, 'requestChanges'])->whereNumber('application')->name('request-changes');
        });

        Route::middleware('role:superadmin,operations')
            ->prefix('operations')
            ->name('operations.')
            ->group(function () {
                Route::get('/', [WorkspaceController::class, 'operations'])->name('dashboard');
                Route::get('moderation', [OperationsModerationController::class, 'index'])
                    ->name('moderation.index');
                Route::post('products/{product}/approve', [OperationsModerationController::class, 'approve'])
                    ->name('products.approve');
                Route::post('products/{product}/reject', [OperationsModerationController::class, 'reject'])
                    ->name('products.reject');
                Route::post('campaigns/{campaign}/approve', [OperationsModerationController::class, 'approveCampaign'])
                    ->name('campaigns.approve');
                Route::post('campaigns/{campaign}/reject', [OperationsModerationController::class, 'rejectCampaign'])
                    ->name('campaigns.reject');
                Route::post('dashboard/products/{product}/approve', [OperationsModerationController::class, 'approve'])
                    ->name('dashboard.products.approve');
                Route::post('dashboard/products/{product}/reject', [OperationsModerationController::class, 'reject'])
                    ->name('dashboard.products.reject');
                Route::prefix('homepage')->name('homepage.')->group(function () {
                    Route::get('/', [HomepageController::class, 'index'])->name('index');
                    Route::post('banners', [HomepageController::class, 'storeBanner'])->name('banners.store');
                    Route::post('banners/order', [HomepageController::class, 'reorderBanners'])->name('banners.order');
                    Route::post('banners/{banner}', [HomepageController::class, 'updateBanner'])->whereNumber('banner')->name('banners.update');
                    Route::delete('banners/{banner}', [HomepageController::class, 'destroyBanner'])->whereNumber('banner')->name('banners.destroy');
                    Route::get('search', [HomepageController::class, 'search'])->name('search');
                    Route::post('featured', [HomepageController::class, 'feature'])->name('featured.store');
                    Route::post('featured/order', [HomepageController::class, 'reorderFeatured'])->name('featured.order');
                    Route::post('featured/{placement}/remove', [HomepageController::class, 'unfeature'])->whereNumber('placement')->name('featured.remove');
                    Route::post('campaigns/order', [HomepageController::class, 'reorderCampaigns'])->name('campaigns.order');
                    Route::post('campaigns/{campaign}/feature', [HomepageController::class, 'featureCampaign'])->whereNumber('campaign')->name('campaigns.feature');
                });
            });

        Route::middleware('role:superadmin,support')
            ->get('support', [WorkspaceController::class, 'support'])
            ->name('support.dashboard');
        Route::middleware('role:superadmin,support')
            ->patch('support-cases/{supportCase}', [AdminSupportCaseController::class, 'update'])
            ->name('support-cases.update');

        Route::middleware('role:superadmin,finance')
            ->get('finance', [WorkspaceController::class, 'finance'])
            ->name('finance.dashboard');
        Route::middleware('role:superadmin,finance')->group(function () {
            Route::post('payouts/{payout}/approve', [AdminPayoutController::class, 'approve'])->name('payouts.approve');
            Route::post('payouts/{payout}/hold', [AdminPayoutController::class, 'hold'])->name('payouts.hold');
        });

        // Read-only checks that keep open admin screens current.
        Route::middleware(['role:superadmin,operations,support,finance', 'throttle:admin-live'])->prefix('live')->name('live.')->group(function () {
            Route::get('pulse', [LiveController::class, 'pulse'])->name('pulse');
            Route::get('overview', [LiveController::class, 'overview'])->name('overview');
        });

        // The Admin Centre and staff workspaces read and act through these.
        // Each section checks the viewer's role itself.
        Route::middleware('role:superadmin,operations,support,finance')->prefix('centre')->name('centre.')->group(function () {
            Route::get('/', [CentreController::class, 'pages'])->name('pages');
            Route::get('{section}', [CentreController::class, 'index'])->where('section', '[a-z_-]+')->name('index');
            Route::post('{section}', [CentreController::class, 'create'])->where('section', '[a-z_-]+')->middleware('throttle:60,1')->name('create');
            Route::get('{section}/{record}', [CentreController::class, 'show'])->where(['section' => '[a-z_-]+', 'record' => '[A-Za-z0-9_-]+'])->name('show');
            Route::post('{section}/{record}/{action}', [CentreController::class, 'act'])
                ->where(['section' => '[a-z_-]+', 'record' => '[A-Za-z0-9_-]+', 'action' => '[a-z_]+'])
                ->middleware('throttle:60,1')->name('act');
        });
    });
});

// Behavioural events from the storefront (batched, validated against the event catalogue).
Route::post('a/e', CollectController::class)->middleware('throttle:180,1')->name('analytics.collect');

// Device location: browser permission first, derived areas only in replies.
Route::get('location/device', [DeviceLocationController::class, 'show'])->middleware('throttle:60,1')->name('location.device.show');
Route::post('location/device', [DeviceLocationController::class, 'store'])->middleware('throttle:20,1')->name('location.device.store');
Route::delete('location/device', [DeviceLocationController::class, 'destroy'])->middleware('throttle:20,1')->name('location.device.destroy');
Route::post('webhooks/flutterwave', [FlutterwaveController::class, 'webhook'])->name('webhooks.flutterwave');

// A read-only JSON view of the same records, for signed-in sessions.
Route::prefix('api/v1')->name('api.v1.')->middleware('throttle:120,1')->group(function () {
    Route::get('categories', [V1Controller::class, 'categories'])->name('categories');
    Route::get('products', [V1Controller::class, 'products'])->name('products');

    Route::middleware('auth')->group(function () {
        Route::get('me', [V1Controller::class, 'me'])->name('me');
        Route::get('orders', [V1Controller::class, 'orders'])->name('orders');
        Route::get('orders/{order}', [V1Controller::class, 'order'])->whereNumber('order')->name('orders.show');
        Route::get('addresses', [V1Controller::class, 'addresses'])->name('addresses');
        Route::get('earnings', [V1Controller::class, 'earnings'])->name('earnings');
        Route::get('conversations', [V1Controller::class, 'conversations'])->name('conversations');
        Route::get('notifications', [V1Controller::class, 'notifications'])->name('notifications');
    });
});

require __DIR__.'/settings.php';

// Google sends people back here whether or not they are signed in (a signed-in
// account may be confirming itself), so it sits outside the guest group.
Route::get('auth/google/callback', [GoogleAuthController::class, 'callback'])->middleware('throttle:20,1')->name('auth.google.callback');
Route::get('auth/google/confirm', [GoogleAuthController::class, 'confirm'])->middleware(['auth', 'throttle:20,1'])->name('auth.google.confirm');

// Sign in by phone (SMS code) or Google; email sign-in is Fortify's /login.
// /signup is the "Create account" side of the same page as /login.
Route::middleware('guest')->group(function () {
    Route::get('signup', fn (Request $request) => Inertia::render('auth/access', [
        ...AuthPage::props('signup', $request->session()->get('status')),
        'passwordRules' => Password::defaults()->toPasswordRulesString(),
    ]))->name('signup');
    // SMS-code sign-in; answers 404 until PHONE_SIGN_IN is set.
    Route::post('auth/phone/code', [PhoneAuthController::class, 'sendCode'])->middleware('throttle:phone-code')->name('auth.phone.code');
    Route::post('auth/phone/login', [PhoneAuthController::class, 'login'])->middleware('throttle:phone-verify')->name('auth.phone.login');
    Route::post('auth/phone/register', [PhoneAuthController::class, 'register'])->middleware('throttle:phone-verify')->name('auth.phone.register');
    Route::middleware('throttle:20,1')->group(function () {
        Route::get('auth/google', [GoogleAuthController::class, 'redirect'])->name('auth.google');
        Route::get('auth/google/redirect', [GoogleAuthController::class, 'redirect'])->name('auth.google.redirect');
    });
    // An existing account confirms its password before Google is connected to it.
    Route::get('auth/google/link', [GoogleAuthController::class, 'confirmLinkPage'])->name('auth.google.link');
    Route::post('auth/google/link', [GoogleAuthController::class, 'confirmLink'])->middleware('throttle:20,1')->name('auth.google.link.store');
});
