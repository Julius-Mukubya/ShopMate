<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WishlistController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $items = WishlistItem::query()
            ->with(['product.seller:id,name,role,can_sell,suspended_at', 'product.primaryImage'])
            ->where('user_id', $user->id)
            ->latest()
            ->get()
            ->map(fn (WishlistItem $item): array => [
                'id' => $item->id,
                'productId' => $item->product_id,
                'name' => $item->product->name,
                'category' => $item->product->category,
                'slug' => $item->product->slug,
                'image' => $item->product->primaryImage?->thumbnailUrl(),
                'available' => $item->product->isPublished(),
                'price' => (float) $item->product->price,
                'sellerName' => $item->product->seller->name,
            ])
            ->values()
            ->all();

        return Inertia::render('wishlist/index', [
            'items' => $items,
        ]);
    }

    public function toggle(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
        ]);

        $product = Product::query()->findOrFail((int) $validated['product_id']);
        if (! $product->isPublished()) {
            throw ValidationException::withMessages([
                'product_id' => 'Only approved products can be saved.',
            ]);
        }

        $existing = WishlistItem::query()
            ->where('user_id', $user->id)
            ->where('product_id', $product->id)
            ->first();

        if ($existing !== null) {
            $existing->delete();

            return back()->with('success', 'Removed from wishlist.');
        }

        WishlistItem::query()->create([
            'user_id' => $user->id,
            'product_id' => $product->id,
        ]);

        return back()->with('success', 'Saved to wishlist.');
    }

    public function destroy(Request $request, WishlistItem $wishlistItem): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $wishlistItem->user_id === $user->id, 403);

        $wishlistItem->delete();

        return back()->with('success', 'Removed from wishlist.');
    }
}
