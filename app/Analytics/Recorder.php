<?php

namespace App\Analytics;

use App\Models\BrokerListing;
use App\Models\Product;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * The one door events come in through. It validates against the catalogue, adds what the server
 * knows (category, supplier, trader) instead of trusting the client, never stores a payload the
 * catalogue did not allow, and never lets an analytics failure reach a customer.
 */
final class Recorder
{
    /** @var array<int, array<string, mixed>> */
    private static array $products = [];

    /**
     * Records one event. `$natural` makes the event idempotent: the same name and key is stored once.
     *
     * @param  array<string, mixed>  $attrs
     */
    public static function record(string $name, array $attrs = [], ?string $natural = null, ?CarbonInterface $at = null, ?Request $request = null, bool $afterCommit = true): void
    {
        try {
            if (! isset(Catalogue::EVENTS[$name]) || ! Settings::groupEnabled(Catalogue::EVENTS[$name]['group'])) {
                return;
            }

            $request ??= app()->bound('request') ? request() : null;
            $identity = $request !== null ? Identity::of($request) : null;

            // Business events from the console or a queue have no browser; they are still real events.
            $row = self::row($name, $attrs, $identity, $natural, $at);

            if ($row === null) {
                return;
            }

            $write = fn () => DB::table('analytics_events')->insertOrIgnore($row);
            $afterCommit ? DB::afterCommit($write) : $write();
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /**
     * Stores several client events in one insert. Returns how many were accepted.
     *
     * @param  list<array<string, mixed>>  $events
     */
    public static function ingest(array $events, Request $request): int
    {
        $identity = Identity::of($request);

        if ($identity === null) {
            return 0;
        }

        $rows = [];

        foreach (array_slice($events, 0, 30) as $event) {
            $name = (string) ($event['name'] ?? '');
            $spec = Catalogue::EVENTS[$name] ?? null;

            if ($spec === null || $spec['source'] !== 'client' || ! Settings::groupEnabled($spec['group'])) {
                continue;
            }

            $id = (string) ($event['id'] ?? '');

            if (preg_match('/^[A-Za-z0-9\-]{8,40}$/', $id) !== 1) {
                continue;
            }

            $attrs = [];

            foreach ($spec['attrs'] as $key) {
                if (isset($event[$key]) && is_scalar($event[$key])) {
                    $attrs[$key] = $event[$key];
                }
            }

            $offset = isset($event['ago']) && is_numeric($event['ago']) ? max(0, min(86400, (int) $event['ago'])) : 0;
            $row = self::row($name, $attrs, $identity, 'c:'.$identity['visitor'].':'.$id, now()->subSeconds($offset));

            if ($row !== null) {
                $rows[] = $row;
            }
        }

        if ($rows !== []) {
            DB::table('analytics_events')->insertOrIgnore($rows);
        }

        return count($rows);
    }

    /**
     * @param  array<string, mixed>  $attrs
     * @param  array{visitor: string, session: string, device: string, internal: bool, new_visitor: bool, user: int|null}|null  $identity
     * @return array<string, mixed>|null
     */
    private static function row(string $name, array $attrs, ?array $identity, ?string $natural, ?CarbonInterface $at): ?array
    {
        $at ??= now();
        $user = $identity['user'] ?? null;
        $internal = (bool) ($identity['internal'] ?? false);

        if (isset($attrs['user_id'])) {
            $user = (int) $attrs['user_id'];
        }

        // Without a browser, the event is only kept if it is about a business fact (an order, a request…).
        if ($identity === null && Catalogue::EVENTS[$name]['source'] === 'client') {
            return null;
        }

        $productId = isset($attrs['product_id']) ? (int) $attrs['product_id'] : null;
        $listingId = isset($attrs['listing_id']) ? (int) $attrs['listing_id'] : null;
        $product = $productId !== null ? self::product($productId) : null;
        $broker = isset($attrs['broker_id']) ? (int) $attrs['broker_id'] : null;

        if ($listingId !== null) {
            $listing = BrokerListing::query()->whereKey($listingId)->first(['id', 'broker_id', 'product_id']);

            if ($listing === null || ($productId !== null && $listing->product_id !== $productId)) {
                $listingId = null;
            } else {
                $broker = $listing->broker_id;
                $productId ??= $listing->product_id;
                $product ??= self::product($productId);
            }
        }

        $placement = isset($attrs['placement']) && in_array($attrs['placement'], Catalogue::PLACEMENTS, true) ? (string) $attrs['placement'] : null;
        $feature = isset($attrs['feature']) && isset(Catalogue::FEATURES[$attrs['feature']]) ? (string) $attrs['feature'] : null;

        if ($name === 'feature_used' && $feature === null) {
            return null;
        }

        $term = isset($attrs['term']) ? self::term((string) $attrs['term']) : null;
        $key = sha1($natural ?? ($name.'|'.($identity['session'] ?? '').'|'.microtime(true).'|'.random_int(0, PHP_INT_MAX)));

        return [
            'dedupe_key' => $key,
            'name' => $name,
            'schema_version' => Catalogue::SCHEMA_VERSION,
            'occurred_at' => $at,
            'received_at' => now(),
            'visitor_id' => $identity['visitor'] ?? ($attrs['visitor_id'] ?? null),
            'session_id' => $identity['session'] ?? ($attrs['session_id'] ?? null),
            'user_id' => $user,
            'actor_role' => $attrs['actor_role'] ?? null,
            'product_id' => $productId !== null && $product === null ? null : $productId,
            'variant_id' => isset($attrs['variant_id']) ? (int) $attrs['variant_id'] : null,
            'listing_id' => $listingId,
            'category' => $product['category'] ?? (isset($attrs['category']) ? mb_substr((string) $attrs['category'], 0, 60) : null),
            'subcategory' => isset($product['subcategory']) ? mb_substr((string) $product['subcategory'], 0, 80) : null,
            'seller_id' => $product['seller_id'] ?? (isset($attrs['seller_id']) ? (int) $attrs['seller_id'] : null),
            'broker_id' => $broker,
            'campaign_id' => isset($attrs['campaign_id']) ? (int) $attrs['campaign_id'] : null,
            'banner_id' => isset($attrs['banner_id']) ? (int) $attrs['banner_id'] : null,
            'placement' => $placement,
            'source' => $attrs['source'] ?? null,
            'device' => $identity['device'] ?? ($attrs['device'] ?? null),
            'term' => $term,
            'results' => isset($attrs['results']) ? max(0, (int) $attrs['results']) : null,
            'feature' => $feature,
            'is_internal' => $internal,
            'meta' => isset($attrs['meta']) && is_array($attrs['meta']) ? json_encode(array_slice($attrs['meta'], 0, 8)) : null,
        ];
    }

    /** @return array<string, mixed>|null */
    private static function product(int $id): ?array
    {
        if (! array_key_exists($id, self::$products)) {
            $p = Product::query()->whereKey($id)->first(['id', 'category', 'subcategory', 'seller_id', 'visibility']);
            // Request-only (private) products never appear in public analytics.
            self::$products[$id] = $p === null || ($p->visibility ?? 'public') !== 'public' ? null : ['category' => $p->category, 'subcategory' => $p->subcategory, 'seller_id' => $p->seller_id];
        }

        return self::$products[$id];
    }

    /** Forget cached lookups (used between tests). */
    public static function flush(): void
    {
        self::$products = [];
    }

    /**
     * A search term made safe to store: lower-cased, trimmed, with emails, links and long digit runs
     * (phone numbers, ids) removed. Terms that are mostly identifiers are dropped completely.
     */
    public static function term(string $raw): ?string
    {
        $t = mb_strtolower(trim($raw));
        $t = preg_replace('/https?:\/\/\S+|www\.\S+|\S+@\S+/u', ' ', $t) ?? '';
        $t = preg_replace('/\+?\d[\d\s\-().]{5,}\d/u', ' ', $t) ?? '';
        $t = preg_replace('/[^\p{L}\p{N}\s\-\'&.]/u', ' ', $t) ?? '';
        $t = trim(preg_replace('/\s+/u', ' ', $t) ?? '');

        return mb_strlen($t) < 2 ? null : mb_substr($t, 0, 60);
    }
}
