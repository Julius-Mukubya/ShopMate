<?php

namespace App\Http\Controllers;

use App\Http\Requests\CartCheckoutRequest;
use App\Models\PaymentGroup;
use App\Models\User;
use App\Models\UserAddress;
use App\Services\AddressService;
use App\Services\CartCheckoutService;
use App\Services\FlutterwaveService;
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

        return Inertia::render('cart/checkout', [
            'lines' => $quote['lines'],
            'subtotal' => $quote['subtotal'],
            'currency' => $quote['currency'],
            'blocked' => $quote['blocked'],
            'deliveryOptions' => $quote['deliveryOptions'],
            // Only methods that can really take a payment are listed.
            'paymentMethods' => $flutterwave->isConfigured() ? [[
                'key' => 'flutterwave',
                'label' => 'Mobile money or card',
                'detail' => 'You choose on the secure Flutterwave page.',
            ]] : [],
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
                'phone' => $buyer->phone ?? '',
            ],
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
            $delivery = [
                'shipping_address' => $validated['shipping_address'],
                'shipping_city' => $validated['shipping_city'],
                'shipping_phone' => $validated['shipping_phone'],
            ];

            $group = $checkout->place($buyer, $delivery, $validated['delivery_option'], $validated['idempotency_key'] ?? null, route('payments.flutterwave.callback'));

            // The address book changes only when the customer asks for it.
            if (! empty($validated['save_address'])) {
                $addresses->save($buyer, ['phone' => $delivery['shipping_phone'], 'address' => $delivery['shipping_address'], 'city' => $delivery['shipping_city']]);
            }
        } finally {
            $lock->release();
        }

        if ($group->status === PaymentGroup::SUCCESSFUL) {
            return to_route('orders.index')->with('success', 'This checkout is already paid.');
        }

        return Inertia::location((string) $group->payment_link);
    }
}
