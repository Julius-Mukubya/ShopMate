<?php

namespace App\Http\Controllers;

use App\Analytics\Identity;
use App\Analytics\Recorder;
use App\Enums\OrderStatus;
use App\Models\BrokerListing;
use App\Models\BrokerProfile;
use App\Models\BrokerReview;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Services\BrokerPricingService;
use App\Support\BrokerOffers;
use App\Support\Catalog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Public broker storefronts. A broker's shop is made of their own sellable
 * listings: the supplier's product, stock and fulfilment, at the broker's
 * price. Searching, filtering and paging are done by the database. A broker
 * in good standing keeps a storefront even while nothing is on sale.
 */
class BrokerStorefrontController extends Controller
{
    /** Brokers by shop name, searchable. */
    public function index(Request $request): Response
    {
        $search = $this->term($request);

        $brokers = BrokerProfile::query()
            ->where('status', 'active')
            ->whereHas('user', fn (Builder $user) => $user->activeBroker())
            ->when($search !== '', fn (Builder $query) => $query->where('display_name', 'like', $this->like($search)))
            ->withCount(['listings as listings_count' => fn (Builder $listing) => $this->sellable($listing)])
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->orderBy('display_name')
            ->orderBy('id')
            ->paginate((int) config('catalog.per_page', 24))
            ->withQueryString()
            ->through(fn (BrokerProfile $profile): array => [
                'id' => $profile->user_id,
                'name' => $profile->display_name,
                'slug' => $profile->slug,
                'logo' => $profile->logoUrl(),
                'listingsCount' => (int) $profile->getAttribute('listings_count'),
                'rating' => $this->rounded($profile->getAttribute('reviews_avg_rating')),
                'reviewCount' => (int) $profile->getAttribute('reviews_count'),
            ]);

        return Inertia::render('marketplace/brokers', [
            'filters' => ['search' => $search],
            'brokers' => $brokers,
        ]);
    }

    public function show(Request $request, string $key, BrokerPricingService $pricing): Response|RedirectResponse
    {
        $profile = $this->resolve($key);

        if ($profile instanceof RedirectResponse) {
            return $profile->setTargetUrl($profile->getTargetUrl().($request->getQueryString() ? '?'.$request->getQueryString() : ''));
        }

        $brokerId = $profile->user_id;
        Recorder::record('shop_view', ['broker_id' => $brokerId], 'sv:'.(Identity::of($request)['session'] ?? 'x').':b'.$brokerId.':'.intdiv(now()->getTimestamp(), 600), request: $request, afterCommit: false);
        $search = $this->term($request);
        $category = mb_substr(trim((string) $request->query('category', '')), 0, 60);

        $sellable = fn (Builder $listing) => $this->sellable($listing)->where('broker_id', $brokerId);
        $products = Catalog::products()
            ->whereHas('primaryImage')
            ->whereHas('brokerListings', $sellable)
            ->when($search !== '', fn (Builder $query) => $query->where('products.name', 'like', $this->like($search)))
            ->when($category !== '', fn (Builder $query) => $query->where('products.category', $category))
            ->orderByDesc('products.id')
            ->paginate((int) config('catalog.per_page', 24))
            ->withQueryString();

        $listings = BrokerListing::query()
            ->where('broker_id', $brokerId)
            ->whereIn('product_id', $products->getCollection()->pluck('id'))
            ->with(['broker:id,name,role,can_broker,suspended_at', 'broker.brokerProfile', 'application'])
            ->get()
            ->keyBy('product_id');

        // Stock and eligibility are decided in SQL above; the exact rule is
        // checked once more on the cards shown, so a page and its total agree.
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

        $categories = Product::query()
            ->published()
            ->whereHas('primaryImage')
            ->whereHas('brokerListings', $sellable)
            ->whereNotNull('products.category')
            ->distinct()
            ->orderBy('products.category')
            ->pluck('products.category')
            ->map(fn (string $id): array => ['id' => $id, 'name' => Catalog::categoryName($id) ?? $id])
            ->values()
            ->all();

        $ratings = BrokerReview::query()->where('broker_id', $brokerId)
            ->selectRaw('COUNT(*) as total, AVG(rating) as average')->first();
        $user = $request->user();

        return Inertia::render('marketplace/broker-storefront', [
            'shop' => [
                'id' => $brokerId,
                'name' => $profile->display_name,
                'slug' => $profile->slug,
                'url' => $profile->url(),
                'description' => $profile->bio,
                'logo' => $profile->logoUrl(),
                'cover' => $profile->coverUrl(),
                'since' => $profile->created_at?->toDateString(),
                'rating' => $this->rounded($ratings?->getAttribute('average')),
                'reviewCount' => (int) $ratings?->getAttribute('total'),
            ],
            'filters' => ['search' => $search, 'category' => $category],
            'categories' => $categories,
            'products' => $products->setCollection(collect($cards)),
            'reviews' => BrokerReview::query()->where('broker_id', $brokerId)->with('author:id,name')
                ->latest('id')->limit(10)->get()
                ->map(fn (BrokerReview $review): array => [
                    'id' => $review->id,
                    'author' => $review->author->name ?? 'Customer',
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'createdAt' => $review->created_at?->toDateString(),
                ])->all(),
            'reviewableOrderId' => $user instanceof User ? $this->reviewableOrder($user, $brokerId)?->id : null,
        ]);
    }

    /** A customer rates a broker after an order through them is delivered. */
    public function review(Request $request, string $key): RedirectResponse
    {
        $profile = $this->resolve($key);
        abort_if($profile instanceof RedirectResponse, 404);

        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $order = $this->reviewableOrder($user, $profile->user_id);

        if ($order === null) {
            return back()->withErrors(['rating' => 'You can review a broker after an order through them is delivered.']);
        }

        BrokerReview::query()->create([
            'broker_id' => $profile->user_id,
            'user_id' => $user->id,
            'order_id' => $order->id,
            'rating' => (int) $data['rating'],
            'comment' => isset($data['comment']) && trim($data['comment']) !== '' ? trim($data['comment']) : null,
        ]);

        User::query()->find($profile->user_id)?->notify(new AppNotice('reviews', 'New review of your shop', $data['rating'].'-star review from a customer. Open your shop to read it.', '/broker/dashboard?section=reviews'));

        return back()->with('success', 'Thank you for your review.');
    }

    /**
     * The shop for an address. A plain number is an account id from the first
     * version of these links: it goes to the shop's real address.
     */
    private function resolve(string $key): BrokerProfile|RedirectResponse
    {
        $profile = BrokerProfile::query()->where('slug', $key)->first();

        if ($profile === null && ctype_digit($key)) {
            $broker = User::query()->activeBroker()->find((int) $key);
            abort_if($broker === null, 404);

            return redirect()->to(BrokerProfile::forBroker($broker)->url(), 301);
        }

        abort_if($profile === null || $profile->status !== 'active', 404);
        abort_unless(User::query()->activeBroker()->whereKey($profile->user_id)->exists(), 404);

        return $profile;
    }

    /** A delivered order from this broker the customer has not reviewed yet. */
    private function reviewableOrder(User $user, int $brokerId): ?Order
    {
        return Order::query()
            ->where('buyer_id', $user->id)
            ->where('broker_id', $brokerId)
            ->where('status', OrderStatus::Delivered)
            ->whereNotIn('id', BrokerReview::query()->select('order_id'))
            ->orderBy('id')
            ->first();
    }

    /**
     * @param  Builder<BrokerListing>  $listing
     * @return Builder<BrokerListing>
     */
    private function sellable(Builder $listing): Builder
    {
        return $listing->buyable();
    }

    private function term(Request $request): string
    {
        return mb_substr(trim((string) $request->query('search', '')), 0, 100);
    }

    private function like(string $term): string
    {
        return '%'.addcslashes($term, '%_'.chr(92)).'%';
    }

    private function rounded(mixed $value): ?float
    {
        return $value === null ? null : round((float) $value, 1);
    }
}
