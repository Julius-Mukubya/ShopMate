<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Http\Requests\CheckoutRequest;
use App\Models\BrokerListing;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\BrokerPricingService;
use App\Services\FlutterwaveService;
use App\Services\InventoryService;
use App\Support\OrderSnapshot;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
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
    ) {}

    public function store(CheckoutRequest $request): Response|RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $validated = $request->validated();

        // One checkout at a time per buyer, so a double tap cannot make two orders.
        $lock = Cache::lock("checkout:{$buyer->id}", 60);

        if (! $lock->get()) {
            throw ValidationException::withMessages([
                'payment' => 'Your payment is already being prepared. Please wait a moment.',
            ]);
        }

        try {
            return $this->placeOrder($buyer, $validated);
        } finally {
            $lock->release();
        }
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function placeOrder(User $buyer, array $validated): Response|RedirectResponse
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

        $quantity = (int) $validated['quantity'];
        $variant = $this->inventory->variantFor($product, $validated['product_variant_id'] ?? null);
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

        return Inertia::location($paymentLink);
    }

    /**
     * The order and its stock hold are saved together or not at all.
     *
     * @param  array{unit_price: string, gross_amount: string, platform_fee_amount: string, broker_earning_amount: string, seller_net_amount: string, base_unit_price: string, platform_fee_percent: string, broker_markup_percent: string|null, broker_earning_model: string|null, broker_commission_percent: string|null}  $split
     * @param  array<string, string>  $delivery
     * @param  array<string, mixed>  $validated
     */
    private function createOrder(User $buyer, Product $product, ?ProductVariant $variant, ?BrokerListing $listing, ?int $cartItemId, int $quantity, array $split, array $delivery, array $validated): Order
    {
        return DB::transaction(function () use ($buyer, $product, $variant, $listing, $cartItemId, $quantity, $split, $delivery, $validated): Order {
            $order = Order::query()->create([
                'idempotency_key' => $validated['idempotency_key'] ?? null,
                'tx_ref' => 'flw-'.Str::uuid()->toString(),
                'buyer_id' => $buyer->id,
                'seller_id' => $product->seller_id,
                'broker_id' => $listing?->broker_id,
                'product_id' => $product->id,
                'broker_listing_id' => $listing?->id,
                'product_variant_id' => $variant?->id,
                'product_name' => $product->name,
                'variant_label' => $variant?->label(),
                'cart_item_id' => $cartItemId,
                'quantity' => $quantity,
                'unit_price' => $split['unit_price'],
                'gross_amount' => $split['gross_amount'],
                'platform_fee_amount' => $split['platform_fee_amount'],
                'broker_earning_amount' => $split['broker_earning_amount'],
                'seller_net_amount' => $split['seller_net_amount'],
                ...OrderSnapshot::for($product, $variant, $listing, $buyer, $split),
                'currency' => (string) config('services.flutterwave.currency', 'UGX'),
                ...$delivery,
                'status' => OrderStatus::PendingPayment,
                'payment_status' => PaymentStatus::Pending,
            ]);

            $this->inventory->reserve($order);

            return $order;
        });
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
