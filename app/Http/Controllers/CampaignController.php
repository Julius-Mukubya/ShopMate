<?php

namespace App\Http\Controllers;

use App\Models\Campaign;
use App\Models\Product;
use App\Support\Catalog;
use Inertia\Inertia;
use Inertia\Response;

class CampaignController extends Controller
{
    /** A running campaign's page; others are not found. */
    public function show(Campaign $campaign): Response
    {
        abort_unless($campaign->isRunning(), 404);
        $campaign->load('seller.sellerProfile');

        $products = Catalog::products()
            ->whereIn('products.id', $campaign->products()->select('products.id'))
            ->orderByRaw('(COALESCE(compare_at_price, price) - price) / price DESC')
            ->orderByDesc('products.id')
            ->get();

        abort_if($products->isEmpty(), 404);

        return Inertia::render('marketplace/campaign', [
            'campaign' => Catalog::campaign($campaign),
            'products' => $products->map(fn (Product $product): array => Catalog::card($product)),
        ]);
    }
}
