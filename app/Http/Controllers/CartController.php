<?php

namespace App\Http\Controllers;

use App\Enums\BrokerListingStatus;
use App\Enums\ProductStatus;
use App\Models\BrokerListing;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CartController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $items = CartItem::query()
            ->with([
                'product:id,seller_id,name,price,status',
                'product.seller:id,name',
                'brokerListing:id,broker_id,listing_price,status',
                'brokerListing.broker:id,name',
            ])
            ->where('user_id', $user->id)
            ->latest()
            ->get()
            ->map(function (CartItem $item): array {
                $unitPrice = $item->brokerListing !== null
                    ? (float) $item->brokerListing->listing_price
                    : (float) $item->product->price;

                return [
                    'id' => $item->id,
                    'productId' => $item->product_id,
                    'brokerListingId' => $item->broker_listing_id,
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

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'broker_listing_id' => ['nullable', 'integer', 'exists:broker_listings,id'],
            'quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $product = Product::query()->findOrFail($validated['product_id']);
        if ($product->status !== ProductStatus::Approved) {
            throw ValidationException::withMessages([
                'product_id' => 'This product is not available.',
            ]);
        }

        $brokerListingId = $validated['broker_listing_id'] ?? null;
        if ($brokerListingId !== null) {
            $listing = BrokerListing::query()->findOrFail($brokerListingId);
            if ($listing->product_id !== $product->id || $listing->status !== BrokerListingStatus::Active) {
                throw ValidationException::withMessages([
                    'broker_listing_id' => 'This broker listing is not active.',
                ]);
            }
        }

        $existing = CartItem::query()
            ->where('user_id', $user->id)
            ->where('product_id', $product->id)
            ->where('broker_listing_id', $brokerListingId)
            ->first();

        if ($existing !== null) {
            $existing->quantity = min(1000, $existing->quantity + (int) $validated['quantity']);
            $existing->save();
        } else {
            CartItem::query()->create([
                'user_id' => $user->id,
                'product_id' => $product->id,
                'broker_listing_id' => $brokerListingId,
                'quantity' => (int) $validated['quantity'],
            ]);
        }

        return back()->with('success', 'Added to shopping cart.');
    }

    public function update(Request $request, CartItem $cartItem): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $cartItem->user_id === $user->id, 403);

        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);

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
