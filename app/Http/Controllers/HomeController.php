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

        $newest = fn (?string $category, int $limit, array $except = []) => Catalog::products()
            ->when($category !== null, fn ($q) => $q->where('category', $category))
            ->when($except !== [], fn ($q) => $q->whereNotIn('products.id', $except))
            ->latest()
            ->orderByDesc('id')
            ->limit($limit)
            ->get()
            ->map(fn (Product $product): array => Catalog::card($product));

        $products = $newest(null, 24);
        // Category rows skip what "New arrivals" already shows above them.
        $arrivals = $products->take(12)->pluck('id')->all();

        return Inertia::render('home', [
            // The first twelve are "New arrivals", the rest "Discover more".
            'products' => $products,
            'collections' => collect(['gadget', 'fashion', 'home-living'])
                ->mapWithKeys(function (string $category) use ($newest, $arrivals): array {
                    $others = $newest($category, 6, $arrivals);

                    // A small catalogue repeats rather than leaving the row empty.
                    return [$category => $others->count() >= 4 ? $others : $newest($category, 6)];
                }),
            // Biggest discounts first; the row is hidden when there are none.
            'deals' => Catalog::products()
                ->whereColumn('compare_at_price', '>', 'price')
                ->orderByRaw('(compare_at_price - price) / price DESC')
                ->limit(12)
                ->get()
                ->map(fn (Product $product): array => Catalog::card($product)),
            // Made in Uganda: a local hook, from the sellers' own product details.
            'madeInUganda' => Catalog::products()
                ->whereHas('details', fn ($query) => $query->where('name', 'feature')->where('value', 'made-in-uganda'))
                ->latest()
                ->orderByDesc('id')
                ->limit(12)
                ->get()
                ->map(fn (Product $product): array => Catalog::card($product)),
            // Big cards with four types each, shown in two places on the page.
            'categoryGroups' => array_slice(Catalog::categoryGroups(), 0, 8),
            // Approved shop campaigns running today (Christmas, Black Friday…).
            'campaigns' => Catalog::runningCampaigns(3),
            'shops' => Catalog::shops()
                ->orderByDesc('is_verified')
                ->orderByDesc('products_count')
                // More than are shown, so the page can put shops near the shopper first.
                ->limit(20)
                ->get()
                ->map(fn (SellerProfile $profile): array => [
                    ...Catalog::shop($profile),
                    'previews' => Catalog::shopPreviews($profile->user_id),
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
