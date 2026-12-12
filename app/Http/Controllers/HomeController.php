<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\SourcingRequest;
use App\Services\ContentService;
use App\Support\Catalog;
use App\Support\Marketplace\Offers;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    /** Each product row shows one line: five cards on desktop. */
    private const ROW = 5;

    public function __invoke(Request $request, ContentService $content): Response|RedirectResponse
    {
        // Older search links pointed at the home page.
        $query = array_filter($request->only(['search', 'category']), 'is_string');

        if ($query !== []) {
            return to_route('catalog.index', $query);
        }

        // A listing appears in one row only: each row skips the ones above it.
        $shown = [];
        $row = function (callable $scope, string $sort) use (&$shown): array {
            $cards = Offers::take(
                $scope(Product::query()->published()->whereHas('primaryImage')),
                $sort,
                self::ROW,
                $shown,
            );
            $shown = [...$shown, ...array_column($cards, 'key')];

            return $cards;
        };

        // Biggest discounts first; the row is hidden when there are none.
        $deals = $row(fn (Builder $q) => $q->whereColumn('compare_at_price', '>', 'price'), 'discount');
        // Made in Uganda: a local hook, from the sellers' own product details.
        $madeInUganda = $row(fn (Builder $q) => $q
            ->whereHas('details', fn ($details) => $details->where('name', 'feature')->where('value', 'made-in-uganda')), 'recommended');
        // Picked last, though shown above Made in Uganda: the narrow rows choose
        // first so a small catalogue does not leave them empty.
        $arrivals = $row(fn (Builder $q) => $q, 'newest');

        return Inertia::render('home', [
            // Pictures and wording staff chose for the hero; empty slots keep the built-in art.
            'heroSlides' => (object) $content->heroSlides(),
            'deals' => $deals,
            'products' => $arrivals,
            'madeInUganda' => $madeInUganda,
            // Recently viewed (kept on the device) leaves these out.
            'shownIds' => array_values(array_unique(array_merge(...array_map(fn (array $cards): array => array_column($cards, 'id'), [$deals, $arrivals, $madeInUganda])))),
            // One box per category, each with up to four of its types.
            'categoryGroups' => Catalog::categoryGroups(),
            // Approved shop campaigns running today (Christmas, Black Friday…).
            'campaigns' => Catalog::runningCampaigns(3),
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
