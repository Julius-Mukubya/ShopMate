<?php

namespace App\Analytics;

use Illuminate\Support\Facades\DB;

/**
 * The whole-period history of behavioural counts, for periods that reach back past the raw-event cut-off.
 *
 * The detailed tables of a report are worked out from raw events, so after pruning they cover only the days that are still
 * kept. This adds, under them, counts for the whole period taken from raw events where they exist and from the daily summary
 * where they do not (never both for one day). It never adds daily unique visitors together, so only event counts appear, and
 * it says plainly that the detailed tables cover a shorter span.
 */
final class History
{
    /**
     * Which counts each report page keeps after pruning: [title, split, events, label of the keys].
     *
     * @var array<string, list<array{0: string, 1: string, 2: list<string>, 3: string}>>
     */
    private const SPECS = [
        'usage:platform' => [['Page views by device', 'device', ['page_view'], 'text'], ['Page views by hour of day', 'hour', ['page_view'], 'hour'], ['Page views by day of the week', 'weekday', ['page_view'], 'weekday']],
        'usage:customers' => [['Features opened', 'feature', ['feature_used'], 'text']],
        'usage:traders' => [['Features opened', 'feature', ['feature_used'], 'text']],
        'marketing:sources' => [['Page views by traffic source', 'source', ['page_view'], 'text']],
        'marketing:homepage' => [['Banner impressions', 'banner', ['banner_impression'], 'banner'], ['Banner clicks', 'banner', ['banner_click'], 'banner'], ['Campaign views and opens', 'campaign', ['campaign_view'], 'campaign']],
        'marketing:campaigns' => [['Campaign views and opens', 'campaign', ['campaign_view'], 'campaign']],
        'time:patterns' => [['Page views by hour of day', 'hour', ['page_view'], 'hour'], ['Page views by day of the week', 'weekday', ['page_view'], 'weekday']],
        'time:days' => [['Page views by day of the week', 'weekday', ['page_view'], 'weekday']],
        'products:most_viewed' => [['Products viewed', 'product', ['product_view'], 'product']],
        'products:most_carted' => [['Products added to cart', 'product', ['cart_add'], 'product']],
        'products:most_wishlisted' => [['Products added to wishlist', 'product', ['wishlist_add'], 'product']],
        'products:attention_no_purchase' => [['Products viewed', 'product', ['product_view'], 'product']],
        'products:low_visibility' => [['Product impressions', 'product', ['product_impression'], 'product']],
        'businesses:traffic' => [['Shop and product views by supplier', 'seller', ['shop_view', 'product_view'], 'seller']],
        'businesses:top' => [['Shop and product views by supplier', 'seller', ['shop_view', 'product_view'], 'seller']],
        'businesses:limited_visibility' => [['Shop and product views by supplier', 'seller', ['shop_view', 'product_view'], 'seller']],
        'categories:categories' => [['Product views by category', 'category', ['product_view'], 'category'], ['Searches made on a category page', 'category', ['search'], 'category']],
        'customers:funnel' => [['Steps taken', 'name', ['product_view', 'cart_add', 'checkout_started', 'order_placed'], 'event']],
        'customers:overview' => [['Steps taken', 'name', ['product_view', 'wishlist_add', 'cart_add', 'checkout_started', 'order_placed'], 'event']],
        'customers:interests' => [['Searches', 'term', ['search'], 'text']],
        'demand:requests' => [['Product requests posted', 'name', ['request_created'], 'event']],
        'geography:current' => [['Page views by shopper area', 'district', ['page_view'], 'text']],
    ];

    /**
     * The pages that keep a history, as "module:view" keys.
     *
     * @return list<string>
     */
    public static function covered(): array
    {
        return array_keys(self::SPECS);
    }

    /**
     * @return array{detailed_from: string|null, blocks: list<array<string, mixed>>}
     */
    public static function blocks(string $module, string $view, Period $period, Filters $filters): array
    {
        $specs = self::SPECS["{$module}:{$view}"] ?? null;
        $cut = Behaviour::prunedBefore();

        if ($specs === null || $cut === null || $cut <= $period->utcFrom()->setTimezone(Sql::TZ)->toDateString()) {
            return ['detailed_from' => null, 'blocks' => []];
        }

        $blocks = [['type' => 'note', 'tone' => 'info', 'title' => 'Detailed and historical figures', 'text' => 'Raw events before '.$cut.' have been removed. The tables above are worked out from the detail that is kept, which starts on '.$cut.'. The counts below cover the whole period, using the daily summary for the earlier days. They are event counts only: people and conversion rates cannot be rebuilt from daily summaries'.($filters->active() !== [] ? ', and they ignore the filters you chose' : '').'.']];

        foreach ($specs as [$title, $split, $names, $labels]) {
            $counts = Behaviour::byDimension($split, $names, $period, 15);
            $items = [];

            foreach (self::label($labels, $counts) as $label => $n) {
                $items[] = ['label' => (string) $label, 'value' => $n];
            }

            $blocks[] = ['type' => 'bars', 'title' => $title.', whole period', 'kind' => 'count', 'items' => $items, 'shape' => in_array($labels, ['hour', 'weekday'], true) ? 'sequence' : 'ranking', 'note' => 'From raw events and daily summaries combined.'];
        }

        return ['detailed_from' => $cut, 'blocks' => $blocks];
    }

    /**
     * @param  array<string, int>  $counts
     * @return array<string, int>
     */
    private static function label(string $kind, array $counts): array
    {
        if ($counts === []) {
            return [];
        }

        $keys = array_map('strval', array_keys($counts));
        $names = match ($kind) {
            'product' => DB::table('products')->whereIn('id', $keys)->pluck('name', 'id')->all(),
            'seller' => DB::table('users')->whereIn('id', $keys)->pluck('name', 'id')->all(),
            'banner' => DB::table('banners')->whereIn('id', $keys)->pluck('title', 'id')->all(),
            'campaign' => DB::table('campaigns')->whereIn('id', $keys)->pluck('title', 'id')->all(),
            default => [],
        };
        $weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        $out = [];

        foreach ($counts as $key => $n) {
            $label = match ($kind) {
                'hour' => sprintf('%02d:00', (int) $key),
                'weekday' => $weekdays[(int) $key] ?? (string) $key,
                'event' => Catalogue::EVENTS[$key]['label'] ?? (string) $key,
                'category' => ucwords(str_replace(['-', '_'], ' ', (string) $key)),
                'product', 'seller', 'banner', 'campaign' => (string) ($names[$key] ?? ucfirst($kind).' #'.$key.' (removed)'),
                default => (string) $key,
            };
            $out[$label] = ($out[$label] ?? 0) + $n;
        }

        return $out;
    }
}
