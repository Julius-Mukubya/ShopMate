<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\RedirectResponse;

class ProductCatalogController extends Controller
{
    /** Old slug links go to the single product page. */
    public function show(string $slug): RedirectResponse
    {
        $product = Product::query()->published()->where('slug', $slug)->firstOrFail();

        return to_route('catalog.product.show', $product->id, 301);
    }
}
