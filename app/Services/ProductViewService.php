<?php

namespace App\Services;

use App\Analytics\Recorder;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Lottery;

/**
 * Remembers which products a visitor looked at (once a day each) so that
 * "Customers also viewed" rests on what customers really did. Nothing is
 * invented: with too little data it returns nothing and the section hides.
 */
class ProductViewService
{
    /** A visitor's key: the account, or the browser session. Hashed, never the id itself. */
    public function viewerKey(Request $request): ?string
    {
        $user = $request->user();

        if ($user instanceof User) {
            return hash('sha256', 'user:'.$user->id);
        }

        return $request->hasSession() ? hash('sha256', 'session:'.$request->session()->getId()) : null;
    }

    public function record(Request $request, Product $product): void
    {
        $agent = strtolower((string) $request->userAgent());
        $key = $this->viewerKey($request);

        // Crawlers and link checkers are not customers.
        if ($key === null || $agent === '' || preg_match('/bot|crawl|spider|slurp|preview|monitor|curl|wget/', $agent) === 1) {
            return;
        }

        // The same visitor opening the same page again within ten minutes is one view.
        Recorder::record('product_view', ['product_id' => $product->id, 'listing_id' => $request->integer('brokerListingId') ?: null], 'pv:'.$key.':'.$product->id.':'.intdiv(now()->getTimestamp(), 600), request: $request, afterCommit: false);

        DB::table('product_views')->insertOrIgnore([
            'product_id' => $product->id,
            'viewer_key' => $key,
            'viewed_on' => now()->toDateString(),
        ]);

        // Nothing runs on a schedule yet, so old rows are cleared now and then as views arrive.
        Lottery::odds(1, 500)->winner(fn () => DB::table('product_views')->where('viewed_on', '<', now()->subDays(180)->toDateString())->delete())->choose();
    }

    /**
     * The products this account looked at most recently, newest first. It is the account's own list: the same person on
     * another device sees it, and another account on the same device does not.
     *
     * @return list<int>
     */
    public function recentFor(User $user, int $limit = 12): array
    {
        /** @var list<int> $ids */
        $ids = DB::table('product_views')
            ->where('viewer_key', hash('sha256', 'user:'.$user->id))
            ->groupBy('product_id')
            ->orderByRaw('max(id) desc')
            ->limit($limit)
            ->pluck('product_id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        return $ids;
    }

    /**
     * Products that other visitors looked at as well as these ones, most shared first.
     * A product needs the minimum number of different visitors in common.
     *
     * @param  list<int>  $productIds
     * @return list<int>
     */
    public function alsoViewed(array $productIds, ?string $exceptViewer = null, int $limit = 8): array
    {
        if ($productIds === []) {
            return [];
        }

        $since = now()->subDays((int) config('catalog.also_viewed.days', 90))->toDateString();

        $shared = DB::table('product_views as seen')
            ->select('seen.viewer_key')
            ->whereIn('seen.product_id', $productIds)
            ->where('seen.viewed_on', '>=', $since)
            ->when($exceptViewer !== null, fn ($query) => $query->where('seen.viewer_key', '!=', $exceptViewer))
            ->distinct();

        /** @var list<int> $ids */
        $ids = DB::table('product_views as also')
            ->joinSub($shared, 'shared', 'shared.viewer_key', '=', 'also.viewer_key')
            ->whereNotIn('also.product_id', $productIds)
            ->where('also.viewed_on', '>=', $since)
            ->groupBy('also.product_id')
            ->havingRaw('count(distinct also.viewer_key) >= ?', [(int) config('catalog.also_viewed.min_viewers', 3)])
            ->orderByRaw('count(distinct also.viewer_key) desc')
            ->orderByDesc('also.product_id')
            ->limit($limit * 2)
            ->pluck('also.product_id')
            ->map(fn (mixed $id): int => (int) $id)
            ->all();

        return $ids;
    }
}
