<?php

namespace App\Http\Controllers;

use App\Support\FeaturedProducts;
use Inertia\Inertia;
use Inertia\Response;

class ProductCatalogController extends Controller
{
    public function show(string $slug): Response
    {
        $products = FeaturedProducts::all();
        $product = null;

        foreach ($products as $candidate) {
            if ($candidate['slug'] === $slug) {
                $product = $candidate;
                break;
            }
        }

        abort_if($product === null, 404);

        $relatedProducts = array_values(array_filter(
            $products,
            static fn (array $candidate): bool => $candidate['slug'] !== $slug,
        ));

        return Inertia::render('product/show', [
            'product' => $product,
            'relatedProducts' => array_slice($relatedProducts, 0, 3),
        ]);
    }
}
