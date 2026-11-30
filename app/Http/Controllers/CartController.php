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
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CartController extends Controller
{
    public function index(Request $request, BrokerPricingService $pricing): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $items = CartItem::query()
            ->with([
                'product',
                'product.primaryImage',
                'variant',
                'product.seller:id,name',
                'brokerListing',
                'brokerListing.broker:id,name',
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
                    'sellerName' => $item->product->seller->name,
                    'brokerName' => $item->brokerListing?->broker->name,
                    'quantity' => $item->quantity,
                    'unitPrice' => $unitPrice,
                    'lineTotal' => round($unitPrice * $item->quantity, 2),
                ];
            })
            ->values()
            ->all();

        return Inertia::render('cart/index', [
            'items' => $items,
            'shippingDefaults' => [
                'address' => $user->shipping_address ?? '',
                'city' => $user->shipping_city ?? '',
                'phone' => $user->phone ?? '',
            ],
        ]);
    }

    public function store(Request $request, BrokerPricingService $pricingService, InventoryService $inventory, CartService $cart): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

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

        $cart->add($user, $product, $variant, $brokerListingId, (int) $validated['quantity']);

        return back()->with('success', 'Added to shopping cart.');
    }

    public function update(Request $request, CartItem $cartItem, InventoryService $inventory): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $cartItem->user_id === $user->id, 403);

        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);

        $inventory->assertCanBuy($cartItem->product, $cartItem->variant, (int) $validated['quantity']);
        $cartItem->quantity = (int) $validated['quantity'];
        $cartItem->save();

        return back();
    }

    public function destroy(Request $request, CartItem $cartItem): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $cartItem->user_id === $user->id, 403);

        $cartItem->delete();

        return back()->with('success', 'Item removed from cart.');
    }
}
