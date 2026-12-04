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
        $order = DB::transaction(function () use ($buyer, $product, $variant, $listing, $cartItemId, $quantity, $split, $delivery): Order {
            $order = Order::query()->create([
                'order_number' => 'SM-'.strtoupper(Str::random(8)),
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
            ]);

            throw ValidationException::withMessages([
                'payment' => 'We could not start the payment. You have not been charged. Please try again.',
            ]);
        }

        $order->update(['payment_link' => $paymentLink]);

        return Inertia::location($paymentLink);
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
