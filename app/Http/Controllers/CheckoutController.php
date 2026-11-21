<?php

namespace App\Http\Controllers;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Http\Requests\CheckoutRequest;
use App\Models\BrokerListing;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\BrokerPricingService;
use App\Services\FlutterwaveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class CheckoutController extends Controller
{
    public function __construct(
        private readonly BrokerPricingService $pricingService,
        private readonly FlutterwaveService $flutterwaveService,
    ) {}

    public function store(CheckoutRequest $request): Response|RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $validated = $request->validated();
        $product = Product::query()->findOrFail($validated['product_id']);

        if ($product->status !== ProductStatus::Approved) {
            throw ValidationException::withMessages([
                'product_id' => 'This product is not available for purchase.',
            ]);
        }

        $listing = null;
        $application = null;

        if (! empty($validated['broker_listing_id'])) {
            $listing = BrokerListing::query()
                ->with('application')
                ->findOrFail($validated['broker_listing_id']);

            if ($listing->product_id !== $product->id || $listing->status !== BrokerListingStatus::Active) {
                throw ValidationException::withMessages([
                    'broker_listing_id' => 'This broker listing is not active.',
                ]);
            }

            $application = $listing->application;
            if ($application === null || $application->status !== BrokerApplicationStatus::Approved) {
                throw ValidationException::withMessages([
                    'broker_listing_id' => 'The broker partnership for this listing is no longer active.',
                ]);
            }
        }

        $quantity = (int) $validated['quantity'];
        $split = $this->pricingService->calculateOrderSplit($product, $listing, $application, $quantity);

        $shippingAddress = $validated['shipping_address'] ?? $buyer->shipping_address;
        $shippingCity = $validated['shipping_city'] ?? $buyer->shipping_city;
        $shippingPhone = $validated['shipping_phone'] ?? $buyer->phone;

        if (! empty($validated['shipping_address']) || ! empty($validated['shipping_city']) || ! empty($validated['shipping_phone'])) {
            $buyer->update([
                'shipping_address' => $shippingAddress,
                'shipping_city' => $shippingCity,
                'phone' => $shippingPhone,
            ]);
        }

        $order = Order::query()->create([
            'order_number' => 'SM-'.strtoupper(Str::random(8)),
            'tx_ref' => 'flw-'.Str::uuid()->toString(),
            'buyer_id' => $buyer->id,
            'seller_id' => $product->seller_id,
            'broker_id' => $listing?->broker_id,
            'product_id' => $product->id,
            'broker_listing_id' => $listing?->id,
            'quantity' => $quantity,
            'unit_price' => $split['unit_price'],
            'gross_amount' => $split['gross_amount'],
            'platform_fee_amount' => $split['platform_fee_amount'],
            'broker_earning_amount' => $split['broker_earning_amount'],
            'seller_net_amount' => $split['seller_net_amount'],
            'currency' => (string) config('services.flutterwave.currency', 'UGX'),
            'shipping_address' => $shippingAddress,
            'shipping_city' => $shippingCity,
            'shipping_phone' => $shippingPhone,
            'status' => OrderStatus::PendingPayment,
            'payment_status' => PaymentStatus::Pending,
        ]);

        $paymentLink = $this->flutterwaveService->initializePayment(
            $order,
            $buyer,
            route('payments.flutterwave.callback'),
        );

        return Inertia::location($paymentLink);
    }
}
