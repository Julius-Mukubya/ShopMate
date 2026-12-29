<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\SourcingRequest;
use App\Seo\HomeSeo;
use App\Seo\Seo;
use App\Services\ContentService;
use App\Support\Catalog;
use App\Support\Marketplace\Offers;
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

    /** Staff may feature up to this many products and shops on the homepage. */
    private const FEATURED = 10;

    private const FEATURED_SHOPS = 6;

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

        // What staff chose to feature, in their order. Only listings that may be shown now are used.
        $featured = $this->featured($content, $shown);
        // Biggest discounts first; the row is hidden when there are none.
        $deals = $row(fn (Builder $q) => $q->whereColumn('compare_at_price', '>', 'price'), 'discount');
        // Made in Uganda: a local hook, from the sellers' own product details.
        $madeInUganda = $row(fn (Builder $q) => $q
            ->whereHas('details', fn ($details) => $details->where('name', 'feature')->where('value', 'made-in-uganda')), 'recommended');
        // Picked last, though shown above Made in Uganda: the narrow rows choose
        // first so a small catalogue does not leave them empty.
        $arrivals = $row(fn (Builder $q) => $q, 'newest');

        app(Seo::class)->page('AIRE | Online Shopping in Uganda: Everything Within Reach', (string) config('seo.description'), '/')
            ->fallback(HomeSeo::fallback([...$featured, ...$deals, ...$arrivals, ...$madeInUganda]));

        return Inertia::render('home', [
            // The banners staff scheduled for the hero and the two promotional places; empty places stay empty.
            'banners' => $content->homeBanners(),
            'featured' => $featured,
            'featuredShops' => $this->featuredShops($content),
            'deals' => $deals,
            'products' => $arrivals,
            'madeInUganda' => $madeInUganda,
            // Recently viewed (kept on the device) leaves these out.
            'shownIds' => array_values(array_unique(array_merge(...array_map(fn (array $cards): array => array_column($cards, 'id'), [$featured, $deals, $arrivals, $madeInUganda])))),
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

    /**
     * Featured products, in the order staff gave. Each product appears once, with its supplier's listing first.
     *
     * @param  array<int, mixed>  $shown  card keys already shown; the featured row is first, so it adds to them
     * @return list<array<string, mixed>>
     */
    private function featured(ContentService $content, array &$shown): array
    {
        $ids = $content->featuredProductIds(self::FEATURED);

        if ($ids === []) {
            return [];
        }

        $rows = Offers::query(Product::query()->published()->whereHas('primaryImage')->whereIn('products.id', $ids), 'newest')->get();
        $byProduct = [];

        foreach (Offers::cards($rows) as $card) {
            $byProduct[(int) $card['id']] ??= $card;
        }

        $cards = [];

        foreach ($ids as $id) {
            if (isset($byProduct[$id])) {
                $cards[] = $byProduct[$id];
            }
        }

        $shown = [...$shown, ...array_column($cards, 'key')];

        return $cards;
    }

    /** @return list<array<string, mixed>> */
    private function featuredShops(ContentService $content): array
    {
        $ids = $content->featuredShopIds(self::FEATURED_SHOPS);

        if ($ids === []) {
            return [];
        }

        $profiles = ShopDirectory::query()->whereIn('seller_profiles.id', $ids)->get()->keyBy('id');

        return array_values(array_filter(array_map(
            fn (int $id): ?array => $profiles->has($id) ? ShopDirectory::card($profiles->get($id)) : null,
            $ids,
        )));
    }
}
