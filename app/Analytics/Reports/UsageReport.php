<?php

namespace App\Analytics\Reports;

use App\Analytics\Behaviour;
use App\Analytics\Catalogue;
use App\Analytics\Sql;
use Illuminate\Support\Facades\DB;

/**
 * Which platform features people open, and how often that ends in the thing the feature is for.
 * Opening is read from the browser; completing is read from the business records. Message text and
 * notification content are never read: only that something was sent or read.
 */
class UsageReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'usage', 'label' => 'Platform Usage Intelligence', 'description' => 'Adoption of marketplace, supplier and broker features, and how often use leads to a result.',
            'filters' => ['device'],
            'views' => ['platform' => 'Visits and devices', 'customers' => 'Customer features', 'traders' => 'Supplier and broker features'],
            'basis' => false, 'granularity' => false,
        ];
    }

    protected function build(): array
    {
        return match ($this->view()) {
            'traders' => $this->traders(),
            'customers' => $this->customers(),
            default => $this->platform(),
        };
    }

    /**
     * Visits and page views over time, and the devices they come from. Page views per day keep their history after raw events
     * are pruned (read from the daily summary); sessions are kept for the session retention period.
     *
     * @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>}
     */
    private function platform(): array
    {
        if (! $this->hasBehaviour()) {
            return ['tiles' => [], 'blocks' => [$this->unavailable('Platform usage', 'No visits have been recorded yet. Visits, page views and devices appear as customers use the marketplace.')]];
        }

        $p = $this->period;
        $cmp = $p->hasCompare();
        $sessions = fn ($compare = false) => DB::table('analytics_sessions')->where('is_internal', false)
            ->where('started_at', '>=', $compare ? $p->compareUtcFrom() : $p->utcFrom())->where('started_at', '<', $compare ? $p->compareUtcTo() : $p->utcTo())
            ->when($this->filters->has('device'), fn ($w) => $w->whereIn('device', $this->filters->get('device')));
        $day = Sql::day('started_at')->getValue(DB::connection()->getQueryGrammar());
        $byDay = fn ($compare = false) => $sessions($compare)->addSelect(Sql::raw("{$day} as d, count(*) as n"))->groupBy(Sql::raw('d'))->pluck('n', 'd')->map(fn ($n): int => (int) $n)->all();
        $views = Behaviour::eventsByDay(['page_view'], $p, false, $this->filters->has('device') ? fn ($w) => $w->whereIn('device', $this->filters->get('device')) : null);
        $viewsBefore = $cmp ? Behaviour::eventsByDay(['page_view'], $p, true, $this->filters->has('device') ? fn ($w) => $w->whereIn('device', $this->filters->get('device')) : null) : null;

        $visits = (clone $sessions())->count();
        $visitors = (int) (clone $sessions())->distinct()->count('visitor_id');
        $newShare = $visits > 0 ? round((clone $sessions())->where('is_new_visitor', true)->count() / $visits, 4) : null;
        $devices = (clone $sessions())->selectRaw("coalesce(device, 'unknown') as k, count(*) as n")->groupBy(Sql::raw('k'))->orderByDesc('n')->get();
        $deviceNames = ['mobile' => 'Mobile', 'desktop' => 'Desktop', 'tablet' => 'Tablet', 'unknown' => 'Not recorded'];
        $deviceItems = [];

        foreach ($devices as $r) {
            $deviceItems[] = ['label' => $deviceNames[$r->k] ?? ucfirst((string) $r->k), 'value' => (int) $r->n];
        }

        $tiles = [
            $this->tile('Visits', $visits, 'count', $cmp ? (clone $sessions(true))->count() : null, ['headline' => true]),
            $this->tile('Browsers', $visitors, 'count', $cmp ? (int) (clone $sessions(true))->distinct()->count('visitor_id') : null, ['metric' => 'unique_visitors', 'headline' => true, 'hint' => 'Distinct browsers in the whole period, not a sum of daily figures.']),
            $this->tile('Page views', array_sum($views['days']), 'count', $viewsBefore !== null ? array_sum($viewsBefore['days']) : null),
            $this->tile('Visits from new browsers', $newShare, 'percent'),
        ];

        $blocks = [
            $this->seriesBlock('Visits', 'count', $this->series($byDay(), $cmp ? $byDay(true) : null)),
            $this->seriesBlock('Page views', 'count', $this->series($views['days'], $viewsBefore['days'] ?? null), $views['summarised'] > 0 ? 'Days older than the raw-event retention are read from the daily summary.' : ''),
            $this->distribution('Visits by device', ['visits' => ['label' => 'Visits', 'kind' => 'count', 'measure' => 'visits', 'items' => $deviceItems]], 'Each visit has one device, so the parts add up to all visits.'),
        ];

        return ['tiles' => $tiles, 'blocks' => $blocks];
    }

    /** @return array{0: int, 1: int, 2: int, 3: int} uses, visitors, signed-in users, repeat visitors */
    private function opens(string $feature, mixed $from, mixed $to): array
    {
        $q = DB::table('analytics_events')->where('is_internal', false)->where('name', 'feature_used')->where('feature', $feature)->where('occurred_at', '>=', $from)->where('occurred_at', '<', $to)
            ->when($this->filters->has('device'), fn ($w) => $w->whereIn('device', $this->filters->get('device')));
        $uses = (clone $q)->count();
        $visitors = (int) (clone $q)->distinct()->count('visitor_id');
        $users = (int) (clone $q)->whereNotNull('user_id')->distinct()->count('user_id');
        $days = DB::query()->fromSub((clone $q)->whereNotNull('visitor_id')->addSelect(Sql::raw('visitor_id, count(distinct '.Sql::day('occurred_at')->getValue(DB::connection()->getQueryGrammar()).') as d'))->groupBy('visitor_id'), 'x')->where('d', '>=', 2)->count();

        return [$uses, $visitors, $users, $days];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function customers(): array
    {
        if (! $this->hasBehaviour()) {
            return ['tiles' => [], 'blocks' => [$this->unavailable('Customer feature usage', 'No visits have been recorded yet. Feature use appears as customers browse, search, save and buy.')]];
        }

        $p = $this->period;
        $cmp = $p->hasCompare();
        $active = (int) DB::table('analytics_sessions')->where('is_internal', false)->where('started_at', '>=', $p->utcFrom())->where('started_at', '<', $p->utcTo())->distinct()->count('visitor_id');
        $ev = fn (string $name, $from, $to) => DB::table('analytics_events')->where('is_internal', false)->where('name', $name)->where('occurred_at', '>=', $from)->where('occurred_at', '<', $to);

        $success = function (string $feature, $from, $to) use ($ev): ?int {
            return match ($feature) {
                'search' => $ev('search', $from, $to)->where('results', '>', 0)->count(),
                'wishlist' => $ev('wishlist_add', $from, $to)->count(),
                'cart' => $ev('cart_add', $from, $to)->count(),
                'checkout' => $ev('order_placed', $from, $to)->count(),
                'request_a_product' => DB::table('sourcing_requests')->where('created_at', '>=', $from)->where('created_at', '<', $to)->count(),
                'product_page' => $ev('product_view', $from, $to)->count(),
                'shop_page' => $ev('shop_view', $from, $to)->count(),
                default => null,
            };
        };

        $rows = [];

        foreach (Catalogue::FEATURES as $key => $label) {
            [$uses, $visitors, $users, $repeat] = $this->opens($key, $p->utcFrom(), $p->utcTo());
            $prevUses = $cmp ? $this->opens($key, $p->compareUtcFrom(), $p->compareUtcTo())[0] : null;
            $ok = $success($key, $p->utcFrom(), $p->utcTo());
            $orders = (int) DB::table('analytics_events as e')->where('e.is_internal', false)->where('e.name', 'feature_used')->where('e.feature', $key)->where('e.occurred_at', '>=', $p->utcFrom())->where('e.occurred_at', '<', $p->utcTo())
                ->join('analytics_attributions as a', 'a.session_id', '=', 'e.session_id')->distinct()->count('a.session_id');

            $rows[] = [
                'label' => $label, 'uses' => $uses, 'visitors' => $visitors, 'users' => $users, 'adoption' => $this->rate($visitors, $active), 'repeat' => $repeat,
                'success' => $ok, 'completion' => $ok !== null && $uses > 0 ? round(min(1, $ok / $uses), 4) : null, 'orders' => $orders,
                'change' => $prevUses !== null && $prevUses > 0 ? round(($uses - $prevUses) / $prevUses * 100, 1) : null,
            ];
        }

        $messages = (int) DB::table('conversation_messages')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->count();
        $senders = (int) DB::table('conversation_messages')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->distinct()->count('sender_id');
        $notices = DB::table('notifications')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->selectRaw('count(*) as n, sum(case when read_at is not null then 1 else 0 end) as r')->first();

        return ['tiles' => [
            $this->tile('Browsers active', $active, 'count', null, ['metric' => 'unique_visitors']),
            $this->tile('Searches that found something', $this->rate($ev('search', $p->utcFrom(), $p->utcTo())->where('results', '>', 0)->count(), $ev('search', $p->utcFrom(), $p->utcTo())->count()), 'percent', null, ['metric' => 'search_success']),
            $this->tile('Messages sent', $messages, 'count', null, ['hint' => 'Only the count and the number of senders are read, never the text.']),
            $this->tile('Notices read', $this->rate((int) ($notices->r ?? 0), (int) ($notices->n ?? 0)), 'percent', null, ['hint' => 'Share of notices created in the period that have been opened.']),
        ], 'blocks' => [
            $this->table('Customer features', [$this->col('label', 'Feature'), $this->col('uses', 'Times opened', 'count'), $this->col('visitors', 'Browsers', 'count'), $this->col('users', 'Signed-in users', 'count'), $this->col('adoption', 'Adoption', 'percent'), $this->col('repeat', 'Used on 2+ days', 'count'), $this->col('success', 'Successful actions', 'count'), $this->col('completion', 'Completion', 'percent'), $this->col('orders', 'Visits that then ordered', 'count'), $this->col('change', 'Change in use', 'delta')], $rows,
                'Adoption is browsers that opened the feature over browsers active in the period. Completion is successful actions over times opened, capped at 100%: opening a page is not the same as finishing what it is for. "Visits that then ordered" counts sessions that opened the feature and carry an order; it shows association, not cause.'),
            $this->table('Messaging and notifications (counts only)', [$this->col('label', 'Measure'), $this->col('n', 'Count', 'count')], [
                ['label' => 'Messages sent', 'n' => $messages], ['label' => 'People who sent a message', 'n' => $senders], ['label' => 'Notices created', 'n' => (int) ($notices->n ?? 0)], ['label' => 'Notices read', 'n' => (int) ($notices->r ?? 0)],
            ], 'Message and notice contents are never collected.'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function traders(): array
    {
        $p = $this->period;
        $cmp = $p->hasCompare();
        $n = fn (string $table, string $col, $from, $to, ?callable $where = null) => DB::table($table)->where($col, '>=', $from)->where($col, '<', $to)->when($where !== null, $where)->count();
        $who = fn (string $table, string $col, string $user, $from, $to, ?callable $where = null) => (int) DB::table($table)->where($col, '>=', $from)->where($col, '<', $to)->when($where !== null, $where)->distinct()->count($user);

        $measures = [
            ['Product management', 'Products submitted', 'products', 'created_at', 'seller_id', null],
            ['Inventory management', 'Stock adjustments by suppliers (not sales)', 'inventory_movements', 'created_at', 'actor_id', fn ($q) => $q->where('type', '!=', 'sale')],
            ['Campaign management', 'Campaigns created', 'campaigns', 'created_at', 'seller_id', null],
            ['Broker listings', 'Listings created', 'broker_listings', 'created_at', 'broker_id', null],
            ['Broker partnerships', 'Partnership applications', 'broker_applications', 'created_at', 'broker_id', null],
            ['Product offers', 'Offers made on requests', 'request_offers', 'created_at', 'user_id', null],
            ['Supplier confirmations', 'Sourced offers confirmed by the supplier', 'request_offers', 'supplier_confirmed_at', 'supplier_id', null],
            ['Shop messages', 'Messages sent', 'conversation_messages', 'created_at', 'sender_id', null],
        ];

        $rows = [];

        foreach ($measures as [$label, $what, $table, $col, $user, $where]) {
            $count = $n($table, $col, $p->utcFrom(), $p->utcTo(), $where);
            $prev = $cmp ? $n($table, $col, $p->compareUtcFrom(), $p->compareUtcTo(), $where) : null;
            $rows[] = ['label' => $label, 'what' => $what, 'actions' => $count, 'users' => $who($table, $col, $user, $p->utcFrom(), $p->utcTo(), $where), 'change' => $prev !== null && $prev > 0 ? round(($count - $prev) / $prev * 100, 1) : null];
        }

        $suppliers = DB::table('seller_profiles')->count();
        $brokers = DB::table('broker_profiles')->count();
        $opens = [];

        foreach (['supplier_centre' => $suppliers, 'broker_centre' => $brokers] as $feature => $base) {
            [$uses, $visitors, $users] = $this->opens($feature, $p->utcFrom(), $p->utcTo());
            $opens[] = ['label' => Catalogue::FEATURES[$feature], 'uses' => $uses, 'users' => $users, 'adoption' => $base > 0 ? round(min(1, $users / $base), 4) : null];
        }

        return ['tiles' => [
            $this->tile('Shops', $suppliers, 'count'),
            $this->tile('Broker profiles', $brokers, 'count'),
        ], 'blocks' => [
            $this->table('Supplier and broker actions', [$this->col('label', 'Feature'), $this->col('what', 'Action counted'), $this->col('actions', 'Times', 'count'), $this->col('users', 'Different people', 'count'), $this->col('change', 'Change', 'delta')], $rows, 'Counted from the business records, so they are complete from the day the feature began. Opening a feature is not counted here, only completed actions.'),
            $this->table('Centres opened', [$this->col('label', 'Centre'), $this->col('uses', 'Times opened', 'count'), $this->col('users', 'Signed-in people', 'count'), $this->col('adoption', 'Share of businesses', 'percent')], $opens, $this->hasBehaviour() ? 'Opened visits are recorded when the centre is used by a signed-in business.' : 'Visit tracking has not started, so these are zero.'),
        ]];
    }
}
