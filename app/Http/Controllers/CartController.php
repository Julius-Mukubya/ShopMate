<?php

namespace App\Http\Controllers;

use App\Models\BrokerListing;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\User;
use App\Services\BrokerPricingService;
use App\Services\CartService;
use App\Services\InventoryService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CartController extends Controller
{
    public function index(Request $request, BrokerPricingService $pricing, CartService $cart): Response
    {
        $user = $request->user();
        $items = $user instanceof User ? CartItem::query()
            ->with([
                'product',
                'product.primaryImage',
                'variant',
                'product.seller:id,name,role,can_sell,suspended_at',
                'brokerListing',
                'brokerListing.broker:id,name,role,can_broker,suspended_at',
            ])
            ->where('user_id', $user->id)
            ->latest()
            ->get()
            ->map(function (CartItem $item) use ($pricing): array {
                $unitPrice = (float) $pricing->unitPrice($item->product, $item->brokerListing, $item->variant);

                return [
                    'id' => $item->id,
                    'productId' => $item->product_id,
                    'brokerListingId' => $item->broker_listing_id,
                    'variantId' => $item->product_variant_id,
                    'variantLabel' => $item->variant?->label(),
                    'image' => $item->product->primaryImage?->thumbnailUrl(),
                    'unavailable' => ! $item->product->isPublished() || $item->variant?->archived_at !== null,
                    'productName' => $item->product->name,
                    'description' => Str::limit((string) $item->product->short_description, 70),
                    'sellerName' => $item->product->seller->name,
                    'brokerName' => $item->brokerListing?->broker->name,
                    'quantity' => $item->quantity,
                    'unitPrice' => $unitPrice,
                    'lineTotal' => round($unitPrice * $item->quantity, 2),
                ];
            })
            ->values()
            ->all() : $cart->guestItems($request->session(), $pricing);

        return Inertia::render('cart/index', [
            'items' => $items,
            'notice' => $request->session()->get('cart_notice'),
            'shippingDefaults' => [
                'address' => $user->shipping_address ?? '',
                'city' => $user->shipping_city ?? '',
                'phone' => $user->phone ?? '',
            ],
        ]);
    }

    public function checkout(): RedirectResponse
    {
        return to_route('checkout.show');
    }

    public function store(Request $request, BrokerPricingService $pricingService, InventoryService $inventory, CartService $cart): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'broker_listing_id' => ['nullable', 'integer', 'exists:broker_listings,id'],
            'product_variant_id' => ['nullable', 'integer'],
            'quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $product = Product::query()->findOrFail((int) $validated['product_id']);
        if (! $product->isPublished()) {
            throw ValidationException::withMessages([
                'product_id' => 'This product is not available.',
            ]);
        }

        $brokerListingId = isset($validated['broker_listing_id']) ? (int) $validated['broker_listing_id'] : null;
        if ($brokerListingId !== null) {
            $listing = BrokerListing::query()->with('application')->findOrFail($brokerListingId);
            if ($listing->product_id !== $product->id || ! $pricingService->isListingSellable($listing, $product)) {
                throw ValidationException::withMessages([
                    'broker_listing_id' => 'This broker listing is not active.',
                ]);
            }
        }

        $variant = $inventory->variantFor($product, $validated['product_variant_id'] ?? null);

        if ($user instanceof User) {
            $cart->add($user, $product, $variant, $brokerListingId, (int) $validated['quantity']);
        } else {
            $cart->addGuest($request->session(), $product, $variant, $brokerListingId, (int) $validated['quantity']);
        }

        return back()->with('success', 'Added to shopping cart.');
    }

    public function update(Request $request, string $cartItem, InventoryService $inventory, CartService $cart): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);

        if (! $user instanceof User) {
            $cart->updateGuest($request->session(), $cartItem, (int) $validated['quantity']);

            return back();
        }
        $cartItem = CartItem::query()->findOrFail($cartItem);
        abort_unless($cartItem->user_id === $user->id, 403);

        $inventory->assertCanBuy($cartItem->product, $cartItem->variant, (int) $validated['quantity']);
        $cartItem->quantity = (int) $validated['quantity'];
        $cartItem->save();

        return back();
    }

    public function destroy(Request $request, string $cartItem, CartService $cart): RedirectResponse
    {
        $user = $request->user();
        if (! $user instanceof User) {
            $cart->removeGuest($request->session(), $cartItem);

            return back()->with('success', 'Item removed from cart.');
        }
        $cartItem = CartItem::query()->findOrFail($cartItem);
        abort_unless($cartItem->user_id === $user->id, 403);

        $cartItem->delete();

        return back()->with('success', 'Item removed from cart.');
    }
}
