<?php

namespace App\Analytics\Reports;

use App\Analytics\Behaviour;
use App\Analytics\Settings;
use App\Analytics\Sql;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * What customers want: the Request a Product flow, searches, and the gap between demand and supply.
 * Private requests, offers and request-only products are only ever counted, never named.
 */
class DemandReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'demand', 'label' => 'Market Demand Intelligence', 'description' => 'Product requests, searches and where what customers want is not being met.',
            'filters' => ['category', 'subcategory', 'district'],
            'views' => ['requests' => 'Product requests', 'searches' => 'Searches', 'opportunities' => 'Opportunities (demand vs supply)'],
            'basis' => false, 'granularity' => true,
        ];
    }

    protected function build(): array
    {
        return match ($this->view()) {
            'searches' => $this->searches(),
            'opportunities' => $this->opportunities(),
            default => $this->requests(),
        };
    }

    private function requestsQuery(bool $compare = false): Builder
    {
        $p = $this->period;
        $f = $this->filters;

        return DB::table('sourcing_requests as r')
            ->where('r.created_at', '>=', $compare ? $p->compareUtcFrom() : $p->utcFrom())->where('r.created_at', '<', $compare ? $p->compareUtcTo() : $p->utcTo())
            ->when($f->has('category'), fn ($q) => $q->whereIn('r.category', $f->get('category')))
            ->when($f->has('subcategory'), fn ($q) => $q->whereIn('r.subcategory', $f->get('subcategory')))
            ->when($f->has('district'), fn ($q) => $q->whereIn('r.buyer_id', DB::table('user_addresses')->select('user_id')->where('is_default', true)->whereIn('district', $f->get('district'))));
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function requests(): array
    {
        $cmp = $this->period->hasCompare();
        $q = fn () => $this->requestsQuery();
        $total = $q()->count();
        $totalPrev = $cmp ? $this->requestsQuery(true)->count() : null;
        $now = now();
        $withOffer = $q()->whereExists(fn ($s) => $s->select(DB::raw(1))->from('request_offers as o')->whereColumn('o.sourcing_request_id', 'r.id'))->count();
        $offers = DB::table('request_offers as o')->joinSub($q()->select('r.id', 'r.created_at as requested_at'), 'x', 'x.id', '=', 'o.sourcing_request_id');
        $offerCount = (clone $offers)->count();
        $offerSuppliers = (clone $offers)->where('o.offerer_type', 'supplier')->distinct()->count('o.user_id');
        $offerBrokers = (clone $offers)->where('o.offerer_type', 'broker')->distinct()->count('o.user_id');
        $confirmed = (clone $offers)->where('o.supplier_status', 'confirmed')->count();
        $selected = (clone $offers)->whereNotNull('o.selected_at')->count();

        $firstOffer = DB::table('request_offers as o')->joinSub($q()->select('r.id', 'r.created_at as requested_at'), 'x', 'x.id', '=', 'o.sourcing_request_id')
            ->selectRaw('x.id as rid, x.requested_at as requested_at, min(o.created_at) as first_at')->groupBy('x.id', 'x.requested_at')->limit(20000)->get();
        $firstHours = $firstOffer->map(fn ($r) => max(0, strtotime((string) $r->first_at) - strtotime((string) $r->requested_at)) / 3600);
        $pick = (clone $offers)->whereNotNull('o.selected_at')->selectRaw('x.requested_at as requested_at, min(o.selected_at) as at')->groupBy('x.id', 'x.requested_at')->limit(20000)->get();
        $pickHours = $pick->map(fn ($r) => max(0, strtotime((string) $r->at) - strtotime((string) $r->requested_at)) / 3600);

        $ordered = $q()->whereIn('r.status', ['order_placed', 'completed'])->count();
        $delivered = $q()->whereExists(fn ($s) => $s->select(DB::raw(1))->from('request_offers as o')->join('orders as ord', 'ord.id', '=', 'o.order_id')->whereColumn('o.sourcing_request_id', 'r.id')->where('ord.status', 'delivered'))->count();
        $expired = $q()->where(fn ($w) => $w->where('r.status', 'expired')->orWhere(fn ($i) => $i->whereIn('r.status', ['open', 'offers_received'])->where('r.expires_at', '<', $now)))->count();
        $cancelled = $q()->where('r.status', 'cancelled')->count();
        $reopened = $q()->where('r.renewed_count', '>', 0)->count();
        $unique = $q()->distinct()->count('r.buyer_id');
        $qty = (int) $q()->sum('r.quantity');
        $none = $total - $withOffer;

        $tiles = [
            $this->tile('Product requests', $total, 'count', $totalPrev),
            $this->tile('Customers requesting', $unique, 'count'),
            $this->tile('Units requested', $qty, 'count'),
            $this->tile('Received offers', $withOffer, 'count'),
            $this->tile('No offers yet', $none, 'count', null, ['tone' => 'warn-up']),
            $this->tile('Offers per request', $total > 0 ? round($offerCount / $total, 2) : null, 'decimal'),
            $this->tile('Supplier participants', $offerSuppliers, 'count'),
            $this->tile('Broker participants', $offerBrokers, 'count'),
            $this->tile('Supplier confirmations', $confirmed, 'count'),
            $this->tile('Hours to first offer', $firstHours->isEmpty() ? null : round($firstHours->avg(), 1), 'decimal', null, ['hint' => 'Average, over requests that received an offer.']),
            $this->tile('Hours to a selection', $pickHours->isEmpty() ? null : round($pickHours->avg(), 1), 'decimal'),
            $this->tile('Offers selected', $selected, 'count'),
            $this->tile('Became orders', $ordered, 'count'),
            $this->tile('Delivered purchases', $delivered, 'count'),
            $this->tile('Expired', $expired, 'count'),
            $this->tile('Cancelled', $cancelled, 'count'),
            $this->tile('Reopened', $reopened, 'count', null, ['hint' => 'Requests renewed at least once.']),
            $this->tile('Fulfilment rate', $this->rate($ordered, $total), 'percent', null, ['metric' => 'request_fulfilment']),
        ];

        $byCategory = $q()->selectRaw("coalesce(r.category, '') as c, count(*) as n, coalesce(sum(r.quantity),0) as qty, sum(case when not exists (select 1 from request_offers o where o.sourcing_request_id = r.id) then 1 else 0 end) as none")->groupBy('r.category')->orderByDesc('n')->get();
        $budget = $q()->whereNotNull('r.budget_max')->selectRaw("case when r.budget_max < 50000 then 'Under UGX 50,000' when r.budget_max < 200000 then 'UGX 50,000 – 200,000' when r.budget_max < 1000000 then 'UGX 200,000 – 1,000,000' else 'Over UGX 1,000,000' end as band, count(*) as n")->groupByRaw("case when r.budget_max < 50000 then 'Under UGX 50,000' when r.budget_max < 200000 then 'UGX 50,000 – 200,000' when r.budget_max < 1000000 then 'UGX 200,000 – 1,000,000' else 'Over UGX 1,000,000' end")->get();
        $day = $this->requestsQuery()->addSelect(Sql::raw(Sql::day('r.created_at')->getValue(DB::connection()->getQueryGrammar()).' as d, count(*) as v'))->groupBy('d')->pluck('v', 'd')->map(fn ($v): float => (float) $v)->all();

        return ['tiles' => $tiles, 'blocks' => [
            $this->note('Only counts and categories are shown. What a customer asked for, and the offers made, stay private to the people on the request.', 'info', 'Privacy'),
            $this->seriesBlock('Product requests posted', 'count', $this->series($day)),
            $this->table('Requests by category', [$this->col('label', 'Category'), $this->col('n', 'Requests', 'count'), $this->col('qty', 'Units asked', 'count'), $this->col('none', 'No offers', 'count')], $byCategory->map(fn ($r): array => ['label' => $this->categoryName($r->c), 'n' => (int) $r->n, 'qty' => (int) $r->qty, 'none' => (int) $r->none])->all()),
            $this->bars('Requested budget (highest figure supplied)', 'count', $budget->map(fn ($r): array => ['label' => $r->band, 'value' => (int) $r->n])->all(), 'Only requests that stated a budget.', 'sequence'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function searches(): array
    {
        if (! $this->hasBehaviour()) {
            return ['tiles' => [], 'blocks' => [$this->unavailable('Search intelligence', 'No searches have been recorded yet. This fills as customers use the marketplace search; terms are cleaned of emails, links and phone numbers first.')]];
        }

        $p = $this->period;
        $min = Settings::int('unmet_demand_min');
        $ev = fn ($from, $to) => DB::table('analytics_events')->where('is_internal', false)->where('name', 'search')->whereNotNull('term')->where('occurred_at', '>=', $from)->where('occurred_at', '<', $to);
        $now = $ev($p->utcFrom(), $p->utcTo());
        $prevRows = $p->hasCompare() ? $ev($p->compareUtcFrom(), $p->compareUtcTo())->selectRaw('term, count(*) as n')->groupBy('term')->pluck('n', 'term') : collect();

        $searches = (clone $now)->count();
        $people = (clone $now)->distinct()->count('visitor_id');
        $withResults = (clone $now)->where('results', '>', 0)->count();
        $zero = (clone $now)->where('results', 0)->count();
        $limited = (clone $now)->where('results', '>', 0)->where('results', '<', 3)->count();

        $terms = (clone $now)->selectRaw('term, count(*) as n, count(distinct visitor_id) as people, sum(case when results = 0 then 1 else 0 end) as none, min(results) as fewest, max(results) as most')->groupBy('term')->orderByDesc('n')->limit(300)->get();

        // What happened after a search in the same session: a product view, a cart add, an order.
        $followed = DB::table('analytics_events as s')->where('s.is_internal', false)->where('s.name', 'search')->where('s.occurred_at', '>=', $p->utcFrom())->where('s.occurred_at', '<', $p->utcTo())->whereNotNull('s.session_id')
            ->selectRaw("s.term as term,
                count(distinct s.id) as n,
                count(distinct case when exists (select 1 from analytics_events e where e.session_id = s.session_id and e.name = 'product_view' and e.occurred_at >= s.occurred_at) then s.id end) as viewed,
                count(distinct case when exists (select 1 from analytics_events e where e.session_id = s.session_id and e.name = 'cart_add' and e.occurred_at >= s.occurred_at) then s.id end) as carted,
                count(distinct case when exists (select 1 from analytics_events e where e.session_id = s.session_id and e.name = 'order_placed' and e.occurred_at >= s.occurred_at) then s.id end) as ordered")
            ->groupBy('s.term')->get()->keyBy('term');

        $rows = $terms->map(function ($t) use ($followed, $prevRows): array {
            $f = $followed->get($t->term);
            $n = (int) $t->n;
            $prev = $prevRows->get($t->term);

            return ['term' => $t->term, 'n' => $n, 'people' => (int) $t->people, 'none' => (int) $t->none, 'results' => (int) $t->most,
                'view' => $n > 0 ? round(((int) ($f->viewed ?? 0)) / $n, 4) : null, 'cart' => $n > 0 ? round(((int) ($f->carted ?? 0)) / $n, 4) : null, 'order' => $n > 0 ? round(((int) ($f->ordered ?? 0)) / $n, 4) : null,
                'change' => $prev !== null && $prev > 0 ? round(($n - $prev) / $prev * 100, 1) : ($prev === null && $prevRows->isNotEmpty() ? null : null), 'new' => $prevRows->isNotEmpty() && $prev === null];
        });

        $cols = [$this->col('term', 'Search'), $this->col('n', 'Searches', 'count'), $this->col('people', 'Browsers', 'count'), $this->col('none', 'No results', 'count'), $this->col('view', 'Then viewed a product', 'percent'), $this->col('cart', 'Then added to cart', 'percent'), $this->col('order', 'Then ordered', 'percent'), $this->col('change', 'Change', 'delta')];
        $category = (clone $now)->whereNotNull('category')->selectRaw('category, count(*) as n')->groupBy('category')->orderByDesc('n')->limit(10)->get();
        $repeat = count((clone $now)->selectRaw('visitor_id, term, count(*) as c')->groupBy('visitor_id', 'term')->havingRaw('count(*) >= 2')->get()->all());

        return ['tiles' => [
            $this->tile('Searches', $searches, 'count'),
            $this->tile('Browsers searching', $people, 'count'),
            $this->tile('Search success', $this->rate($withResults, $searches), 'percent', null, ['metric' => 'search_success']),
            $this->tile('No results', $zero, 'count', null, ['tone' => 'warn-up']),
            $this->tile('Few results (1–2)', $limited, 'count'),
            $this->tile('Repeated searches', $repeat, 'count', null, ['hint' => 'The same browser searching the same term twice or more.']),
        ], 'blocks' => [
            ...$this->searchHistory(),
            $this->table('Most searched', $cols, $rows->sortByDesc('n')->take(50)->values()->all(), 'Conversion is the share of searches followed, in the same session, by that step. Many searches stop at the product list, which is normal.'),
            $this->table('Searches that found nothing, repeated at least '.$min.' times', [$this->col('term', 'Search'), $this->col('none', 'Times with no result', 'count'), $this->col('people', 'Browsers', 'count')], $rows->filter(fn ($r) => $r['none'] >= $min)->sortByDesc('none')->values()->all(), 'Possible unmet demand: a lack of results can also mean a spelling or wording difference.'),
            $this->table('Searched often but rarely led to a view', $cols, $rows->filter(fn ($r) => $r['n'] >= max($min, 5) && ($r['view'] ?? 0) < 0.2 && $r['none'] < $r['n'])->sortByDesc('n')->values()->all(), 'At least 5 searches and fewer than one in five followed by a product view.'),
            $this->table('Emerging search terms', $cols, $rows->filter(fn ($r) => $r['new'] && $r['n'] >= $min || (($r['change'] ?? 0) >= Settings::int('growth_threshold') && $r['n'] >= $min))->sortByDesc('n')->values()->all(), $p->hasCompare() ? 'New since the comparison period, or growing past the growth threshold.' : 'Choose a comparison period to see emerging and declining terms.'),
            $this->table('Declining search interests', $cols, $rows->filter(fn ($r) => ($r['change'] ?? 0) <= -Settings::int('growth_threshold') && $r['n'] >= $min)->sortBy('change')->values()->all(), 'Searches down by more than the growth threshold, with at least '.$min.' now.'),
            $this->bars('Searches made on a category page', 'count', $category->map(fn ($r): array => ['label' => $this->categoryName($r->category), 'value' => (int) $r->n])->all(), 'A search typed on the main search box is not tied to a category.'),
        ]];
    }

    /**
     * Search terms for the whole period including days whose raw events have been pruned, which the detailed tables cannot see.
     * Shown only when pruning has cut into the chosen period.
     *
     * @return list<array<string, mixed>>
     */
    private function searchHistory(): array
    {
        $cut = Behaviour::prunedBefore();

        if ($cut === null || $cut <= $this->period->utcFrom()->setTimezone(Sql::TZ)->toDateString()) {
            return [];
        }

        $terms = Behaviour::byDimension('term', ['search'], $this->period, 25);

        return [
            $this->note('Raw searches before '.$cut.' have been removed. The table below counts every search in the period, including those days, from raw events where they exist and from the daily summary where they do not. The detailed tables on this page, and their conversion rates, cover only '.$cut.' onward.', 'info', 'Search history'),
            $this->bars('Most searched, whole period', 'count', array_map(fn (string $t, int $n): array => ['label' => $t, 'value' => $n], array_keys($terms), array_values($terms))),
        ];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function opportunities(): array
    {
        $p = $this->period;
        $min = Settings::int('unmet_demand_min');
        $tracked = $this->hasBehaviour();
        $names = $this->categoryNames();
        $categories = (new CategoryReport($p, $this->filters))->categoryRows();

        $rows = $categories->map(fn (array $c): array => [
            'label' => $c['label'], 'requests' => $c['requests'], 'unfulfilled' => $c['unfulfilled'], 'views' => $c['views'], 'searches' => $c['searches'], 'wishlist' => $c['wishlist'], 'cart' => $c['cart'],
            'orders' => $c['orders'], 'suppliers' => $c['suppliers'], 'products' => $c['products'], 'availability' => $c['availability'],
            'signals' => $c['requests'] + $c['views'] + $c['searches'] + $c['wishlist'],
            'flag' => $this->flag($c, $min),
        ])->sortByDesc('signals')->values();

        $zero = $tracked ? DB::table('analytics_events')->where('is_internal', false)->where('name', 'search')->where('results', 0)->whereNotNull('term')->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo())
            ->selectRaw('term, count(*) as n')->groupBy('term')->havingRaw('count(*) >= ?', [$min])->orderByDesc('n')->limit(25)->get() : collect();

        $repeatedUnfulfilled = DB::table('sourcing_requests as r')->where('r.created_at', '>=', $p->utcFrom())->where('r.created_at', '<', $p->utcTo())
            ->whereNotExists(fn ($s) => $s->select(DB::raw(1))->from('request_offers as o')->whereColumn('o.sourcing_request_id', 'r.id'))
            ->selectRaw("coalesce(r.category,'') as c, coalesce(r.subcategory,'') as s, count(*) as n")->groupBy('r.category', 'r.subcategory')->havingRaw('count(*) >= ?', [$min])->orderByDesc('n')->get();

        $ranges = DB::table('sourcing_requests')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->whereNotNull('budget_max')
            ->selectRaw("case when budget_max < 50000 then 'Under UGX 50,000' when budget_max < 200000 then 'UGX 50,000 – 200,000' when budget_max < 1000000 then 'UGX 200,000 – 1,000,000' else 'Over UGX 1,000,000' end as band, count(*) as n")
            ->groupByRaw("case when budget_max < 50000 then 'Under UGX 50,000' when budget_max < 200000 then 'UGX 50,000 – 200,000' when budget_max < 1000000 then 'UGX 200,000 – 1,000,000' else 'Over UGX 1,000,000' end")->get();

        $districts = DB::table('sourcing_requests as r')->join('user_addresses as a', function ($j): void {
            $j->on('a.user_id', '=', 'r.buyer_id')->where('a.is_default', true);
        })->where('r.created_at', '>=', $p->utcFrom())->where('r.created_at', '<', $p->utcTo())
            ->whereNotExists(fn ($s) => $s->select(DB::raw(1))->from('request_offers as o')->whereColumn('o.sourcing_request_id', 'r.id'))
            ->selectRaw("coalesce(a.district, 'Not stated') as d, count(*) as n")->groupBy('a.district')->orderByDesc('n')->limit(15)->get();

        $blocks = [
            $this->note('Demand signals are views, searches, wishlist adds and product requests; supply is suppliers, products and the share in stock. They are shown side by side, and a flag only appears when a stated rule is met with at least '.$min.' signals. There is no combined opportunity score.', 'info', 'How to read this'),
            $this->table('Demand against supply, by category', [
                $this->col('label', 'Category'), $this->col('requests', 'Requests', 'count'), $this->col('unfulfilled', 'No offers', 'count'), $this->col('views', 'Views', 'count'), $this->col('searches', 'Searches', 'count'), $this->col('wishlist', 'Wishlist', 'count'),
                $this->col('cart', 'Cart adds', 'count'), $this->col('orders', 'Orders', 'count'), $this->col('suppliers', 'Suppliers', 'count'), $this->col('products', 'Products', 'count'), $this->col('availability', 'In stock', 'percent'), $this->col('flag', 'Flag'),
            ], $rows->all(), 'Flags: "Few suppliers" = two or fewer suppliers and demand; "Low availability" = under 60% in stock; "Requests unmet" = requests with no offers at or above the threshold.'),
            $this->table('Requests that received no offer, by category', [$this->col('label', 'Category'), $this->col('sub', 'Subcategory'), $this->col('n', 'Requests', 'count')], $repeatedUnfulfilled->map(fn ($r): array => ['label' => $this->categoryName($r->c), 'sub' => $r->s !== '' ? $r->s : '—', 'n' => (int) $r->n])->all(), 'Repeatedly unfulfilled: at least '.$min.' requests in the same category and subcategory. Only categories are shown, never the requests.'),
            $this->bars('Common requested price ranges', 'count', $ranges->map(fn ($r): array => ['label' => $r->band, 'value' => (int) $r->n])->all(), '', 'sequence'),
            $this->table('Unmet requests by buyer\'s default delivery district', [$this->col('label', 'District'), $this->col('n', 'Requests with no offer', 'count')], $districts->map(fn ($r): array => ['label' => $r->d, 'n' => (int) $r->n])->all(), 'The district is the one on the requester\'s default address, and only for requesters who saved one.'),
        ];

        if ($tracked) {
            $blocks[] = $this->table('Searched for and not found', [$this->col('term', 'Search'), $this->col('n', 'Times with no result', 'count')], $zero->map(fn ($r): array => ['term' => $r->term, 'n' => (int) $r->n])->all(), 'Repeated at least '.$min.' times. A search with no results may be a wording difference rather than missing products.');
        } else {
            $blocks[] = $this->unavailable('Searched for and not found', 'No searches have been recorded yet.');
        }

        return ['tiles' => [
            $this->tile('Requests with no offer', (int) $rows->sum('unfulfilled'), 'count', null, ['tone' => 'warn-up']),
            $this->tile('Categories flagged', (int) $rows->filter(fn ($r) => $r['flag'] !== '—')->count(), 'count'),
            $this->tile('Searches with no result', $tracked ? (int) $zero->sum('n') : null, 'count', null, ['hint' => 'Terms repeated at least the threshold number of times.']),
            $this->tile('Categories with few suppliers', (int) $rows->filter(fn ($r) => str_contains($r['flag'], 'Few suppliers'))->count(), 'count'),
        ], 'blocks' => $blocks];
    }

    /** @param  array<string, mixed>  $c */
    private function flag(array $c, int $min): string
    {
        $flags = [];
        $signals = $c['requests'] + $c['views'] + $c['searches'] + $c['wishlist'];

        if ($c['suppliers'] <= 2 && $signals >= $min) {
            $flags[] = 'Few suppliers';
        }

        if (($c['availability'] ?? 1) < 0.6 && $signals >= $min) {
            $flags[] = 'Low availability';
        }

        if ($c['unfulfilled'] >= $min) {
            $flags[] = 'Requests unmet';
        }

        return $flags === [] ? '—' : implode(', ', $flags);
    }
}
