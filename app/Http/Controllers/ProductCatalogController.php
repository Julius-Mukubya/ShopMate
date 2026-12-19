<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Seo\ProductSeo;
use Illuminate\Http\RedirectResponse;

class ProductCatalogController extends Controller
{
    /** Old slug links go to the single product page. */
    public function show(string $slug): RedirectResponse
    {
        $product = Product::query()->published()->where('slug', $slug)->firstOrFail();

        return redirect(ProductSeo::path($product), 301);
    }
}
