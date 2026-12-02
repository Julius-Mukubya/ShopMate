<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Support\Catalog;
use App\Support\ShopDirectory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    /** Each product row shows one line: five cards on desktop. */
    private const ROW = 5;

    public function __invoke(Request $request): Response|RedirectResponse
    {
        // Older search links pointed at the home page.
        $query = array_filter($request->only(['search', 'category']), 'is_string');

        if ($query !== []) {
            return to_route('catalog.index', $query);
        }

        // A product appears in one row only: each row skips the ones above it.
        $shown = [];
        $row = function (callable $scope) use (&$shown): array {
            $cards = $scope(Catalog::products()
                ->whereHas('primaryImage')
                ->whereNotIn('products.id', $shown ?: [0]))
                ->limit(self::ROW)
                ->get()
                ->map(fn (Product $product): array => Catalog::card($product))
                ->all();
            $shown = [...$shown, ...array_column($cards, 'id')];

            return $cards;
        };

        // Biggest discounts first; the row is hidden when there are none.
        $deals = $row(fn (Builder $q) => $q
            ->whereColumn('compare_at_price', '>', 'price')
            ->orderByRaw('(compare_at_price - price) / price DESC'));
        // Made in Uganda: a local hook, from the sellers' own product details.
        $madeInUganda = $row(fn (Builder $q) => $q
            ->whereHas('details', fn ($details) => $details->where('name', 'feature')->where('value', 'made-in-uganda'))
            ->latest()
            ->orderByDesc('id'));
        // Picked last, though shown above Made in Uganda: the narrow rows choose
        // first so a small catalogue does not leave them empty.
        $arrivals = $row(fn (Builder $q) => $q->latest()->orderByDesc('id'));

        return Inertia::render('home', [
            'deals' => $deals,
            'products' => $arrivals,
            'madeInUganda' => $madeInUganda,
            // Recently viewed (kept on the device) leaves these out.
            'shownIds' => $shown,
            // One box per category, each with up to four of its types.
            'categoryGroups' => Catalog::categoryGroups(),
            // Approved shop campaigns running today (Christmas, Black Friday…).
            'campaigns' => Catalog::runningCampaigns(3),
            // More than the four shown, so the page can put nearby shops first.
            'shops' => ShopDirectory::query()
                ->orderByDesc('is_verified')
                ->orderByRaw('rating_avg IS NULL')
                ->orderByDesc('rating_avg')
                ->orderByDesc('products_count')
                ->limit(20)
                ->get()
                ->map(fn (SellerProfile $profile): array => ShopDirectory::card($profile)),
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
