<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\WishlistItem;
use App\Support\FeaturedProducts;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProductCatalogController extends Controller
{
    public function show(Request $request, string $slug): Response
    {
        $dbProduct = Product::query()
            ->with('seller:id,name')
            ->where('status', ProductStatus::Approved)
            ->where('slug', $slug)
            ->first();

        $featured = FeaturedProducts::all();
        $user = $request->user();

        if ($dbProduct !== null) {
            $isWishlisted = $user !== null && WishlistItem::query()
                ->where('user_id', $user->id)
                ->where('product_id', $dbProduct->id)
                ->exists();

            return Inertia::render('product/show', [
                'product' => [
                    'id' => $dbProduct->id,
                    'slug' => $dbProduct->slug,
                    'name' => $dbProduct->name,
                    'category' => ucfirst($dbProduct->category),
                    'seller' => $dbProduct->seller->name,
                    'sellerType' => 'Supplier',
                    'price' => (float) $dbProduct->price,
                    'rating' => 5.0,
                    'reviews' => $dbProduct->reviews()->count(),
                    'image' => 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=600&h=600&fit=crop',
                    'description' => $dbProduct->description ?? 'Approved marketplace product.',
                ],
                'isWishlisted' => $isWishlisted,
                'relatedProducts' => array_slice($featured, 0, 3),
            ]);
        }

        $product = null;

        foreach ($featured as $candidate) {
            if ($candidate['slug'] === $slug) {
                $product = $candidate;
                break;
            }
        }

        abort_if($product === null, 404);

        $relatedProducts = array_values(array_filter(
            $featured,
            static fn (array $candidate): bool => $candidate['slug'] !== $slug,
        ));

        return Inertia::render('product/show', [
            'product' => $product,
            'relatedProducts' => array_slice($relatedProducts, 0, 3),
        ]);
    }
}
