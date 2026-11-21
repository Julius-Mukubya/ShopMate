<?php

namespace App\Http\Controllers\Seller;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProductRequest;
use App\Models\BrokerApplication;
use App\Models\Order;
use App\Models\Payout;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\StoreMessage;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    public function dashboard(Request $request): Response
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        $initialView = match ($request->query('view')) {
            'products' => 'Products',
            'brokers' => 'Brokers',
            default => 'Overview',
        };

        $profile = $seller->sellerProfile;

        $brokerApplications = BrokerApplication::query()
            ->with('broker:id,name,email')
            ->where('seller_id', $seller->id)
            ->latest()
            ->get()
            ->map(fn (BrokerApplication $app): array => [
                'id' => $app->id,
                'brokerId' => $app->broker_id,
                'brokerName' => $app->broker->name,
                'brokerEmail' => $app->broker->email,
                'status' => $app->status->value,
                'pricingModel' => $app->pricing_model?->value,
                'commissionRate' => $app->commission_rate,
                'maxMarkupPercent' => $app->max_markup_percent,
                'pitchNote' => $app->pitch_note,
                'reviewNote' => $app->review_note,
                'createdAt' => $app->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        $sellerOrders = Order::query()
            ->with(['product:id,name', 'buyer:id,name', 'broker:id,name'])
            ->where('seller_id', $seller->id)
            ->latest()
            ->get()
            ->map(fn (Order $order): array => [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'productName' => $order->product->name,
                'buyerName' => $order->buyer->name,
                'brokerName' => $order->broker?->name,
                'quantity' => $order->quantity,
                'grossAmount' => $order->gross_amount,
                'brokerEarningAmount' => $order->broker_earning_amount,
                'sellerNetAmount' => $order->seller_net_amount,
                'currency' => $order->currency,
                'status' => $order->status->value,
                'paymentStatus' => $order->payment_status->value,
                'createdAt' => $order->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        $sellerPayouts = Payout::query()
            ->where('user_id', $seller->id)
            ->latest()
            ->get()
            ->map(fn (Payout $payout): array => [
                'id' => $payout->id,
                'amount' => $payout->amount,
                'method' => $payout->method,
                'status' => $payout->status,
                'createdAt' => $payout->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        $sellerReviews = ProductReview::query()
            ->with(['product:id,name', 'user:id,name'])
            ->whereHas('product', fn ($q) => $q->where('seller_id', $seller->id))
            ->latest()
            ->get()
            ->map(fn (ProductReview $review): array => [
                'id' => $review->id,
                'productName' => $review->product->name,
                'author' => $review->user->name,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'createdAt' => $review->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        $inboxMessages = StoreMessage::query()
            ->with(['sender:id,name', 'recipient:id,name'])
            ->where(function ($q) use ($seller): void {
                $q->where('recipient_id', $seller->id)->orWhere('sender_id', $seller->id);
            })
            ->latest()
            ->limit(50)
            ->get()
            ->map(fn (StoreMessage $msg): array => [
                'id' => $msg->id,
                'senderId' => $msg->sender_id,
                'senderName' => $msg->sender->name,
                'recipientId' => $msg->recipient_id,
                'recipientName' => $msg->recipient->name,
                'body' => $msg->body,
                'createdAt' => $msg->created_at?->toDateTimeString(),
            ])
            ->values()
            ->all();

        return Inertia::render('seller/dashboard', [
            'sellerName' => $seller->name,
            'sellerEmail' => $seller->email,
            'initialView' => $initialView,
            'products' => $this->productRows($seller),
            'platformMarkupCap' => (float) PlatformSetting::getValue(
                'broker_markup_cap',
                config('marketplace.broker_markup_cap', 20),
            ),
            'brokerSettings' => [
                'businessName' => $profile?->business_name ?? $seller->name,
                'category' => $profile?->category ?? '',
                'location' => $profile?->location ?? '',
                'description' => $profile?->description ?? '',
                'isAcceptingBrokers' => $profile?->is_accepting_brokers ?? false,
                'brokerPricingModel' => $profile?->broker_pricing_model->value ?? 'commission',
                'defaultCommissionRate' => $profile?->default_commission_rate ?? '10.00',
                'maxMarkupPercent' => $profile?->max_markup_percent ?? '20.00',
                'minOrderValue' => $profile?->min_order_value ?? '0.00',
            ],
            'brokerApplications' => $brokerApplications,
            'sellerOrders' => $sellerOrders,
            'sellerPayouts' => $sellerPayouts,
            'sellerReviews' => $sellerReviews,
            'inboxMessages' => $inboxMessages,
        ]);
    }

    public function index(Request $request): Response
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        return Inertia::render('seller/products', [
            'products' => $this->productRows($seller),
        ]);
    }

    public function store(StoreProductRequest $request): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        $seller->products()->create([
            ...$request->validated(),
            'status' => ProductStatus::PendingReview,
        ]);

        return $request->routeIs('seller.dashboard.products.store')
            ? to_route('seller.dashboard', ['view' => 'products'])
            : to_route('seller.products.index');
    }

    /**
     * @return list<array{id: int, name: string, description: string|null, price: string, status: string, moderationNote: string|null, createdAt: string|null}>
     */
    private function productRows(User $seller): array
    {
        return array_values($seller->products()
            ->latest()
            ->get()
            ->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'description' => $product->description,
                'price' => $product->price,
                'status' => $product->status->value,
                'moderationNote' => $product->moderation_note,
                'createdAt' => $product->created_at?->toDateString(),
            ])
            ->all());
    }
}
