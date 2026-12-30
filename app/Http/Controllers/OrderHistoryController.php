<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OrderHistoryController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        // Suppliers and brokers see the orders of their own business, not a shopper's list.
        if (! $user->canPlaceOrders()) {
            return match (true) {
                $user->canSell() => to_route('seller.dashboard', ['view' => 'orders']),
                $user->canBroker() => to_route('broker.dashboard', ['section' => 'orders']),
                default => to_route('dashboard'),
            };
        }

        $orders = Order::query()
            ->with(['product:id,name,slug', 'product.primaryImage', 'seller:id,name,role,can_sell,suspended_at', 'broker:id,name,role,can_broker,suspended_at'])
            ->where('buyer_id', $user->id)
            ->latest()
            ->get()
            ->map(fn (Order $order): array => [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'productName' => $order->product_name ?? $order->product->name,
                'productSlug' => $order->product?->slug,
                'image' => $order->product?->primaryImage?->thumbnailUrl(),
                'sellerName' => $order->fulfilmentName(),
                'brokerName' => $order->broker_id === null ? null : $order->traderName(),
                'traderName' => $order->traderName(),
                'confirmation' => $order->confirmationMessage(),
                'quantity' => $order->quantity,
                'grossAmount' => $order->payableAmount(),
                'currency' => $order->currency,
                'status' => $order->status->value,
                'paymentStatus' => $order->payment_status->value,
                'paymentMethod' => $order->payment_method,
                'createdAt' => $order->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        return Inertia::render('orders/index', [
            'orders' => $orders,
        ]);
    }
}
