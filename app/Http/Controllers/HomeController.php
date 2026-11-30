<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\SourcingRequest;
use App\Support\Catalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        // Older search links pointed at the home page.
        $query = array_filter($request->only(['search', 'category']), 'is_string');

        if ($query !== []) {
            return to_route('catalog.index', $query);
        }

        return Inertia::render('home', [
            'products' => Catalog::products()
                ->latest()
                ->orderByDesc('id')
                ->limit(12)
                ->get()
                ->map(fn (Product $product): array => Catalog::card($product)),
            'shops' => Catalog::shops()
                ->orderByDesc('is_verified')
                ->orderByDesc('products_count')
                ->limit(4)
                ->get()
                ->map(fn ($profile): array => Catalog::shop($profile)),
            'requests' => SourcingRequest::query()
                ->with('buyer:id,name')
                ->withCount('offers')
                ->whereIn('status', ['open', 'offers_received'])
                ->latest()
                ->limit(3)
                ->get()
                ->map(fn (SourcingRequest $item): array => Catalog::request($item)),
        ]);
    }
}
