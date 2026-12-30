<?php

namespace App\Http\Controllers;

use App\Analytics\Recorder;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Http\Requests\CheckoutRequest;
use App\Location\DeliveryLocation;
use App\Models\BrokerListing;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\BrokerPricingService;
use App\Services\CartCheckoutService;
use App\Services\FlutterwaveService;
use App\Services\InventoryService;
use App\Services\OrderPlacementService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class CheckoutController extends Controller
{
    /** How long an unpaid order's payment page is reused for the same checkout. */
    private const REUSE_MINUTES = 30;

    public function __construct(
        private readonly BrokerPricingService $pricingService,
        private readonly FlutterwaveService $flutterwaveService,
        private readonly InventoryService $inventory,
        private readonly OrderPlacementService $placement,
        private readonly CartCheckoutService $checkout,
    ) {}

    public function store(CheckoutRequest $request): Response|RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $validated = $request->validated();

        // A confirmed position or written directions stand in for a typed address.
        $where = DeliveryLocation::addressFor($validated);
        $validated['shipping_address'] = $where['address'];
        $validated['shipping_city'] = $where['city'];

        Recorder::record('checkout_started', ['user_id' => $buyer->id, 'meta' => ['buy_now' => 1]], 'co:'.$buyer->id.':'.intdiv(now()->getTimestamp(), 1800), request: $request, afterCommit: false);

        // Cash on delivery is the method while online payments are off. Online payment stays here, ready for
        // the day the gateway is switched on, and is used only when it is asked for (or is the only one on).
        $method = $this->methodFor($validated['payment_method'] ?? null);

        if ($method === Order::PAY_ONLINE && ! $this->flutterwaveService->isEnabled()) {
            throw ValidationException::withMessages(['payment_method' => 'Online payment is not available. Choose cash on delivery.']);
        }

        // One checkout at a time per buyer, so a double tap cannot make two orders.
        $lock = Cache::lock("checkout:{$buyer->id}", 60);

        if (! $lock->get()) {
            throw ValidationException::withMessages([
                'payment' => 'Your payment is already being prepared. Please wait a moment.',
            ]);
        }

        try {
            return $method === Order::PAY_ON_DELIVERY
                ? $this->placeCashOnDelivery($buyer, $validated)
                : $this->placeOrder($buyer, $validated);
        } finally {
            $lock->release();
        }
    }

    /** The method asked for, or the one that works today: cash on delivery unless the gateway is on. */
    private function methodFor(mixed $requested): string
    {
        if ($requested === Order::PAY_ON_DELIVERY || $requested === Order::PAY_ONLINE) {
            return $requested;
        }

        return $this->flutterwaveService->isEnabled() ? Order::PAY_ONLINE : Order::PAY_ON_DELIVERY;
    }

    /**
     * Buy now with cash on delivery: the same service, checks, stock locks and notices as the cart, for one offer.
     *
     * @param  array<string, mixed>  $validated
     */
    private function placeCashOnDelivery(User $buyer, array $validated): RedirectResponse
    {
        [$product, $listing, $variant] = $this->offer($validated);

        $delivery = [
            'shipping_address' => $validated['shipping_address'],
            'shipping_city' => $validated['shipping_city'],
            'shipping_phone' => $validated['shipping_phone'],
        ];

        $group = $this->checkout->placeBuyNow($buyer, [
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'broker_listing_id' => $listing?->id,
            'quantity' => (int) $validated['quantity'],
            'cart_item_id' => isset($validated['cart_item_id']) ? (int) $validated['cart_item_id'] : null,
        ], $delivery, CartCheckoutService::DELIVERY_BY_SELLER, $validated['idempotency_key'] ?? null, route('payments.flutterwave.callback'), Order::PAY_ON_DELIVERY);

        DeliveryLocation::snapshot(Order::query()->where('payment_group_id', $group->id), $validated);

        $buyer->update([
            'shipping_address' => $delivery['shipping_address'],
            'shipping_city' => $delivery['shipping_city'],
            'phone' => $delivery['shipping_phone'],
        ]);

        return to_route('checkout.confirmation', $group);
    }

    /**
     * The product, broker offer and option a checkout asks for, once each is known to be on sale.
     *
     * @param  array<string, mixed>  $validated
     * @return array{0: Product, 1: BrokerListing|null, 2: ProductVariant|null}
     */
    private function offer(array $validated): array
    {
        $product = Product::query()->findOrFail((int) $validated['product_id']);

        if (! $product->isPublished()) {
            throw ValidationException::withMessages([
                'product_id' => 'This product is not available for purchase.',
            ]);
        }

        $listing = null;

        if (! empty($validated['broker_listing_id'])) {
            $listing = BrokerListing::query()
                ->with('application')
                ->findOrFail((int) $validated['broker_listing_id']);

            if ($listing->product_id !== $product->id || ! $this->pricingService->isListingSellable($listing, $product)) {
                throw ValidationException::withMessages([
                    'broker_listing_id' => 'This broker offer is no longer available.',
                ]);
            }
        }

        return [$product, $listing, $this->inventory->variantFor($product, $validated['product_variant_id'] ?? null)];
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function placeOrder(User $buyer, array $validated): Response|RedirectResponse
    {
        [$product, $listing, $variant] = $this->offer($validated);

        $quantity = (int) $validated['quantity'];
        $split = $this->pricingService->calculateOrderSplit($product, $listing, $quantity, $variant);

        $delivery = [
            'shipping_address' => $validated['shipping_address'],
            'shipping_city' => $validated['shipping_city'],
            'shipping_phone' => $validated['shipping_phone'],
        ];

        $buyer->update([
            'shipping_address' => $delivery['shipping_address'],
            'shipping_city' => $delivery['shipping_city'],
            'phone' => $delivery['shipping_phone'],
        ]);

        // The same checkout sent twice (double tap, retry, two tabs) is one order.
        $repeat = $this->orderForKey($buyer, $validated, $product->id, $listing?->id, $variant?->id, $quantity);

        if ($repeat !== null) {
            return $repeat;
        }

        $cartItemId = $this->matchingCartItemId($buyer, $product, $listing, $variant, $validated['cart_item_id'] ?? null);

        $pending = Order::query()
            ->where('buyer_id', $buyer->id)
            ->where('product_id', $product->id)
            ->where('broker_listing_id', $listing?->id)
            ->where('product_variant_id', $variant?->id)
            ->where('quantity', $quantity)
            ->where($delivery)
            ->where('status', OrderStatus::PendingPayment)
            ->where('payment_status', PaymentStatus::Pending)
            ->whereNotNull('payment_link')
            ->where('created_at', '>=', now()->subMinutes(self::REUSE_MINUTES))
            ->latest('id')
            ->first();

        // Reuse only while the price is unchanged and the stock is still held.
        if ($pending !== null && $pending->gross_amount === $split['gross_amount']
            && $this->inventory->isHeld($pending, $product, $variant)) {
            if ($cartItemId !== null) {
                $pending->update(['cart_item_id' => $cartItemId]);
            }

            return Inertia::location((string) $pending->payment_link);
        }

        if ($quantity < $product->min_order_quantity) {
            throw ValidationException::withMessages([
                'quantity' => "The smallest order for this product is {$product->min_order_quantity}.",
            ]);
        }

        // The order and its stock hold are saved together or not at all.
        try {
            $order = $this->createOrder($buyer, $product, $variant, $listing, $cartItemId, $quantity, $split, $delivery, $validated);
        } catch (UniqueConstraintViolationException $exception) {
            // A simultaneous request with the same key won; answer with its order.
            $repeat = $this->orderForKey($buyer, $validated, $product->id, $listing?->id, $variant?->id, $quantity);

            if ($repeat === null) {
                throw $exception;
            }

            return $repeat;
        }

        try {
            $paymentLink = $this->flutterwaveService->initializePayment(
                $order,
                $buyer,
                route('payments.flutterwave.callback'),
            );
        } catch (Throwable $exception) {
            report($exception);

            $this->inventory->release($order);

            // Keep the record for support, but never show it as awaiting payment.
            $order->update([
                'status' => OrderStatus::Cancelled,
                'payment_status' => PaymentStatus::Failed,
                'idempotency_key' => null,
            ]);

            throw ValidationException::withMessages([
                'payment' => 'We could not start the payment. You have not been charged. Please try again.',
            ]);
        }

        $order->update(['payment_link' => $paymentLink]);
        DeliveryLocation::snapshot(Order::query()->whereKey($order->id), $validated);

        return Inertia::location($paymentLink);
    }

    /**
     * @param  array{unit_price: string, gross_amount: string, platform_fee_amount: string, broker_earning_amount: string, seller_net_amount: string, base_unit_price: string, platform_fee_percent: string, commission_rule_id: int|null, commission_standard_amount: string, broker_markup_percent: string|null, broker_earning_model: string|null, broker_commission_percent: string|null}  $split
     * @param  array<string, string>  $delivery
     * @param  array<string, mixed>  $validated
     */
    private function createOrder(User $buyer, Product $product, ?ProductVariant $variant, ?BrokerListing $listing, ?int $cartItemId, int $quantity, array $split, array $delivery, array $validated): Order
    {
        return $this->placement->create($buyer, $product, $variant, $listing, $cartItemId, $quantity, $split, $delivery, $validated['idempotency_key'] ?? null);
    }

    /**
     * The order a repeated checkout belongs to, as the answer to send again.
     * Null when the key is new, or when the earlier order can no longer be used.
     *
     * @param  array<string, mixed>  $validated
     */
    private function orderForKey(User $buyer, array $validated, int $productId, ?int $listingId, ?int $variantId, int $quantity): Response|RedirectResponse|null
    {
        $key = $validated['idempotency_key'] ?? null;

        if (! is_string($key) || $key === '') {
            return null;
        }

        $order = Order::query()->where('buyer_id', $buyer->id)->where('idempotency_key', $key)->first();

        if ($order === null) {
            return null;
        }

        if ($order->product_id !== $productId || $order->broker_listing_id !== $listingId
            || $order->product_variant_id !== $variantId || $order->quantity !== $quantity) {
            throw ValidationException::withMessages([
                'payment' => 'This checkout has changed. Please review it and try again.',
            ]);
        }

        if ($order->payment_status === PaymentStatus::Successful) {
            return to_route('dashboard')->with('success', "Order {$order->order_number} is already paid.");
        }

        $usable = $order->status === OrderStatus::PendingPayment
            && $order->payment_status === PaymentStatus::Pending
            && $order->created_at !== null
            && $order->created_at->greaterThanOrEqualTo(now()->subMinutes(self::REUSE_MINUTES));

        if ($usable) {
            if ($order->payment_link === null) {
                throw ValidationException::withMessages([
                    'payment' => 'Your payment is already being prepared. Please wait a moment.',
                ]);
            }

            return Inertia::location((string) $order->payment_link);
        }

        // An old, unpaid or failed attempt: free the key so this checkout starts afresh.
        $order->forceFill(['idempotency_key' => null])->save();

        return null;
    }

    /**
     * The buyer's own cart line for this exact product and offer, if any.
     */
    private function matchingCartItemId(User $buyer, Product $product, ?BrokerListing $listing, ?ProductVariant $variant, mixed $cartItemId): ?int
    {
        if ($cartItemId === null) {
            return null;
        }

        $item = CartItem::query()
            ->whereKey((int) $cartItemId)
            ->where('user_id', $buyer->id)
            ->where('product_id', $product->id)
            ->where('broker_listing_id', $listing?->id)
            ->where('product_variant_id', $variant?->id)
            ->first();

        return $item?->id;
    }
}
