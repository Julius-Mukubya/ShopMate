<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\SellerProfile;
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

        $newest = fn (?string $category, int $limit) => Catalog::products()
            ->when($category !== null, fn ($q) => $q->where('category', $category))
            ->latest()
            ->orderByDesc('id')
            ->limit($limit)
            ->get()
            ->map(fn (Product $product): array => Catalog::card($product));

        return Inertia::render('home', [
            // The first twelve are "New arrivals", the rest "Discover more".
            'products' => $newest(null, 24),
            'collections' => collect(['gadget', 'fashion', 'home-living'])
                ->mapWithKeys(fn (string $category): array => [$category => $newest($category, 6)]),
            'shops' => Catalog::shops()
                ->orderByDesc('is_verified')
                ->orderByDesc('products_count')
                ->limit(5)
                ->get()
                ->map(fn (SellerProfile $profile): array => [
                    ...Catalog::shop($profile),
                    'previews' => Product::query()
                        ->published()
                        ->where('seller_id', $profile->user_id)
                        ->whereHas('primaryImage')
                        ->with('primaryImage')
                        ->latest()
                        ->limit(3)
                        ->get()
                        ->map(fn (Product $product): ?string => $product->primaryImage?->thumbnailUrl())
                        ->all(),
                ]),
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
