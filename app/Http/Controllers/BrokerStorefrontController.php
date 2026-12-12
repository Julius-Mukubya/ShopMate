<?php

namespace App\Http\Controllers;

use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\User;
use App\Services\BrokerPricingService;
use App\Support\BrokerOffers;
use App\Support\Catalog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Public broker storefronts. A broker's shop is made of their own eligible
 * listings: the supplier's product, stock and fulfilment, at the broker's
 * price. Nothing here copies a product.
 */
class BrokerStorefrontController extends Controller
{
    /** Brokers with at least one listing a shopper can buy, searchable by name. */
    public function index(Request $request): Response
    {
        $search = mb_substr(trim((string) $request->query('search', '')), 0, 100);

        $counts = BrokerOffers::storefrontCounts();
        $brokers = BrokerOffers::storefronts($counts, $search)
            ->paginate((int) config('catalog.per_page', 24))
            ->withQueryString()
            ->through(fn (User $broker): array => $this->identity($broker) + ['listingsCount' => $counts[$broker->id] ?? 0]);

        return Inertia::render('marketplace/brokers', [
            'filters' => ['search' => $search],
            'brokers' => $brokers,
        ]);
    }

    public function show(Request $request, int $brokerId, BrokerPricingService $pricing): Response
    {
        $broker = User::query()->whereNull('suspended_at')->findOrFail($brokerId);
        abort_unless($broker->canBroker(), 404);

        $search = mb_substr(trim((string) $request->query('search', '')), 0, 100);
        $products = Catalog::products()
            ->whereHas('primaryImage')
            ->whereHas('brokerListings', fn (Builder $listing) => BrokerOffers::visibleListings($listing)->where('broker_id', $broker->id))
            ->when($search !== '', fn (Builder $query) => $query->where('products.name', 'like', '%'.addcslashes($search, '%_\\').'%'))
            ->orderByDesc('products.id')
            ->paginate((int) config('catalog.per_page', 24))
            ->withQueryString();

        $listings = BrokerListing::query()
            ->where('broker_id', $broker->id)
            ->whereIn('product_id', $products->getCollection()->pluck('id'))
            ->with(['broker:id,name,role,can_broker,suspended_at', 'application'])
            ->get()
            ->keyBy('product_id');

        // A listing is shown only while the same rules that allow buying it hold.
        $cards = $products->getCollection()
            ->map(function (Product $product) use ($listings, $pricing): ?array {
                $listing = $listings->get($product->id);

                return $listing instanceof BrokerListing
                    && $product->totalFreeStock() !== 0
                    && $pricing->isListingSellable($listing, $product)
                    ? BrokerOffers::card($product, $listing)
                    : null;
            })
            ->filter()
            ->values()
            ->all();

        abort_if($cards === [] && $search === '' && $products->currentPage() === 1, 404);

        return Inertia::render('marketplace/broker-storefront', [
            'broker' => $this->identity($broker),
            'filters' => ['search' => $search],
            'products' => $products->setCollection(collect($cards)),
        ]);
    }

    /** @return array{id: int, name: string, since: string|null} */
    private function identity(User $broker): array
    {
        return [
            'id' => $broker->id,
            'name' => $broker->name,
            'since' => $broker->created_at?->toDateString(),
        ];
    }
}
