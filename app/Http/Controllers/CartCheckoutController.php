<?php

namespace App\Http\Controllers;

use App\Analytics\Recorder;
use App\Http\Requests\CartCheckoutRequest;
use App\Location\DeliveryLocation;
use App\Models\Order;
use App\Models\PaymentGroup;
use App\Models\User;
use App\Models\UserAddress;
use App\Services\AddressService;
use App\Services\CartCheckoutService;
use App\Services\FlutterwaveService;
use App\Support\PaymentMethods;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/** The checkout page for the whole cart, and the one payment for it. */
class CartCheckoutController extends Controller
{
    public function show(Request $request, CartCheckoutService $checkout, FlutterwaveService $flutterwave): Response|RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $quote = $checkout->quote($buyer);

        if ($quote['lines'] === []) {
            return to_route('cart.index');
        }

        $last = Order::query()->where('buyer_id', $buyer->id)->whereNotNull('shipping_phone')->latest('id')->first();

        Recorder::record('checkout_started', ['user_id' => $buyer->id], 'co:'.$buyer->id.':'.intdiv(now()->getTimestamp(), 1800), request: $request, afterCommit: false);

        return Inertia::render('cart/checkout', [
            'lines' => $quote['lines'],
            'subtotal' => $quote['subtotal'],
            'currency' => $quote['currency'],
            'blocked' => $quote['blocked'],
            'deliveryOptions' => $quote['deliveryOptions'],
            // Cash on delivery works today; the online methods are listed but disabled until a gateway is on.
            'paymentMethods' => PaymentMethods::forCheckout($flutterwave),
            'addresses' => $buyer->addresses()->orderByDesc('is_default')->orderBy('id')->get()
                ->map(fn (UserAddress $a): array => [
                    'id' => $a->id,
                    'label' => $a->label,
                    'name' => $a->recipient_name,
                    'phone' => $a->phone,
                    'address' => $a->address,
                    'city' => $a->city,
                    'isDefault' => $a->is_default,
                ])->values()->all(),
            'defaults' => [
                'address' => $buyer->shipping_address ?? '',
                'city' => $buyer->shipping_city ?? '',
                'phone' => $buyer->phone ?? $last->shipping_phone ?? '',
            ],
            // Where the last order went, so a customer is not asked for it again. They can change it here.
            'lastDelivery' => $last === null ? null : [
                'source' => $last->delivery_location_source,
                'latitude' => $last->delivery_latitude,
                'longitude' => $last->delivery_longitude,
                'accuracy' => $last->delivery_accuracy_m,
                'note' => $last->delivery_note,
                'address' => $last->shipping_address,
                'city' => $last->shipping_city,
                'phone' => $last->shipping_phone,
            ],
        ]);
    }

    /**
     * Checks a promo code against the cart and says what it would take off. Nothing is created or used;
     * the real discount is worked out again, on the server, when the order is placed.
     */
    public function coupon(Request $request, CartCheckoutService $checkout): JsonResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $data = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'payment_method' => ['nullable', 'string', 'in:cod,flutterwave'],
        ]);
        $quote = $checkout->quote($buyer, null, ($data['payment_method'] ?? null) === Order::PAY_ON_DELIVERY ? Order::PAY_ON_DELIVERY : Order::PAY_ONLINE, $data['code']);

        return response()->json([
            'ok' => $quote['couponCode'] !== null,
            'code' => $quote['couponCode'],
            'discount' => $quote['discount'],
            'message' => $quote['couponMessage'],
        ]);
    }

    /** The page shown after an order is placed: what was ordered, who delivers it and what to pay. */
    public function confirmation(Request $request, PaymentGroup $group): Response
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User && $group->buyer_id === $buyer->id, 404);

        $orders = $group->orders()->with('seller')->orderBy('id')->get();
        $first = $orders->first();
        abort_if($first === null, 404);

        $cash = $group->method === Order::PAY_ON_DELIVERY;

        return Inertia::render('cart/confirmation', [
            'cashOnDelivery' => $cash,
            'paid' => $group->status === PaymentGroup::SUCCESSFUL,
            'total' => number_format((float) $group->amount, 2, '.', ''),
            'currency' => $group->currency,
            'deliveryTo' => implode(', ', array_filter([$first->shipping_address, $first->shipping_city])),
            'phone' => $first->shipping_phone,
            'orders' => $orders->map(fn (Order $order): array => [
                'id' => $order->id,
                'number' => $order->order_number,
                'product' => $order->product_name,
                'variant' => $order->variant_label,
                'quantity' => $order->quantity,
                'amount' => $order->payableAmount(),
                'discount' => (float) $order->discount_amount > 0 ? $order->discount_amount : null,
                // Who delivers it: the customer sees the business, never the earnings.
                'deliveredBy' => $order->fulfilmentName(),
            ])->values()->all(),
        ]);
    }

    public function store(CartCheckoutRequest $request, CartCheckoutService $checkout, AddressService $addresses): HttpResponse|RedirectResponse
    {
        $buyer = $request->user();
        abort_unless($buyer instanceof User, 403);

        $validated = $request->validated();

        // One checkout at a time per buyer, so a double tap cannot make two payments.
        $lock = Cache::lock("checkout:{$buyer->id}", 60);

        if (! $lock->get()) {
            throw ValidationException::withMessages(['payment' => 'Your payment is already being prepared. Please wait a moment.']);
        }

        try {
            $where = DeliveryLocation::addressFor($validated);
            $delivery = [
                'shipping_address' => $where['address'],
                'shipping_city' => $where['city'],
                'shipping_phone' => $validated['shipping_phone'],
            ];

            $method = $validated['payment_method'] === Order::PAY_ON_DELIVERY ? Order::PAY_ON_DELIVERY : Order::PAY_ONLINE;
            $group = $checkout->place($buyer, $delivery, $validated['delivery_option'], $validated['idempotency_key'] ?? null, route('payments.flutterwave.callback'), $method, null, $validated['coupon_code'] ?? null);

            DeliveryLocation::snapshot(Order::query()->where('payment_group_id', $group->id), $validated);

            // The address book changes only when the customer asks for it.
            if (! empty($validated['save_address']) && $where['address'] !== '' && $where['city'] !== '' && DeliveryLocation::hasWords($validated)) {
                $addresses->save($buyer, ['phone' => $delivery['shipping_phone'], 'address' => $delivery['shipping_address'], 'city' => $delivery['shipping_city']]);
            }
        } finally {
            $lock->release();
        }

        // A placed order (cash on delivery, or one already paid) goes to its confirmation page.
        if (in_array($group->status, [PaymentGroup::CASH_ON_DELIVERY, PaymentGroup::SUCCESSFUL], true)) {
            return to_route('checkout.confirmation', $group);
        }

        return Inertia::location((string) $group->payment_link);
    }
}
