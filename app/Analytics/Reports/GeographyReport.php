<?php

namespace App\Analytics\Reports;

use App\Analytics\OrderQuery;
use App\Analytics\Settings;
use App\Analytics\Sql;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Where things happen. Three different places are never mixed: where customers registered an address,
 * where businesses are based, and where orders were actually delivered.
 */
class GeographyReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'geography', 'label' => 'Geographic Intelligence', 'description' => 'Delivery areas, customers, businesses and unmet demand across Uganda.',
            'filters' => ['product', 'category', 'subcategory', 'supplier', 'broker', 'payment_method', 'city', 'district', 'business_type', 'segment', 'customer_district'],
            'views' => ['delivery' => 'Delivery areas (orders)', 'current' => 'Customers now (shared location)', 'compare' => 'Compare the four locations', 'people' => 'Customers and requests (registered)', 'businesses' => 'Businesses (registered locations)', 'demand' => 'Regional product demand', 'signals' => 'Where to act'],
            'basis' => false, 'granularity' => true,
        ];
    }

    protected function build(): array
    {
        return match ($this->view()) {
            'current' => $this->current(),
            'compare' => $this->compare(),
            'people' => $this->people(),
            'businesses' => $this->businesses(),
            'signals' => $this->signals(),
            'demand' => $this->demand(),
            default => $this->delivery(),
        };
    }

    /** @return Collection<int, array<string, mixed>> */
    private function areas(): Collection
    {
        $p = $this->period;
        $f = $this->filters;
        $group = function (bool $compare) use ($p, $f) {
            return OrderQuery::make($p, $f, $compare, 'placed')->selectRaw("lower(trim(coalesce(orders.shipping_city, ''))) as city,
                count(*) as placed,
                sum(case when orders.status not in ('pending_payment','cancelled') then 1 else 0 end) as orders,
                sum(case when orders.status not in ('pending_payment','cancelled') then orders.quantity else 0 end) as units,
                sum(case when orders.status not in ('pending_payment','cancelled') then orders.gross_amount else 0 end) as value,
                sum(case when orders.status = 'delivered' then 1 else 0 end) as delivered,
                sum(case when orders.status = 'cancelled' then 1 else 0 end) as cancelled,
                count(distinct case when orders.status not in ('pending_payment','cancelled') then orders.seller_id end) as suppliers,
                count(distinct case when orders.status not in ('pending_payment','cancelled') then orders.buyer_id end) as buyers")->groupBy(Sql::raw('city'))->get()->keyBy('city');
        };
        $cur = $group(false);
        $prev = $p->hasCompare() ? $group(true) : collect();

        $topCat = OrderQuery::make($p, $f, false, 'confirmed')->addSelect(Sql::raw("lower(trim(coalesce(orders.shipping_city, ''))) as city, ".Sql::orderCategory().' as c, sum(orders.gross_amount) as v'))
            ->groupBy(Sql::raw('city'), Sql::raw('c'))->get()->groupBy('city')->map(fn ($g) => $g->sortByDesc('v')->first()->c);

        $times = DB::table('deliveries as d')->join('orders', 'orders.id', '=', 'd.order_id')->whereNotNull('d.delivered_at')->whereNotNull('d.dispatched_at')
            ->whereIn('orders.id', OrderQuery::make($p, $f, false, 'placed')->select('orders.id'))->limit(20000)->get(['orders.shipping_city as city', 'd.dispatched_at as a', 'd.delivered_at as b'])
            ->groupBy(fn ($r) => mb_strtolower(trim((string) $r->city)))->map(fn ($g) => round($g->avg(fn ($r) => max(0, strtotime((string) $r->b) - strtotime((string) $r->a)) / 3600), 1));

        $returns = DB::table('return_requests as r')->join('orders', 'orders.id', '=', 'r.order_id')->whereIn('r.status', ['approved', 'completed'])->whereIn('orders.id', OrderQuery::make($p, $f, false, 'placed')->select('orders.id'))
            ->selectRaw("lower(trim(coalesce(orders.shipping_city, ''))) as city, count(distinct r.order_id) as n")->groupBy(Sql::raw('city'))->pluck('n', 'city');

        return $cur->map(function ($r, $city) use ($prev, $topCat, $times, $returns): array {
            $pv = $prev->get($city);
            $value = (float) $r->value;

            return $this->shape([
                'label' => $city !== '' ? mb_convert_case((string) $city, MB_CASE_TITLE) : 'Not recorded', 'orders' => (int) $r->orders, 'units' => (int) $r->units, 'value' => $value, 'buyers' => (int) $r->buyers, 'suppliers' => (int) $r->suppliers,
                'category' => $this->categoryName($topCat->get($city)),
                'delivered_rate' => (int) $r->orders > 0 ? round($r->delivered / $r->orders, 4) : null, 'hours' => $times->get($city),
                'cancel_rate' => (int) $r->placed > 0 ? round($r->cancelled / $r->placed, 4) : null,
                'return_rate' => (int) $r->delivered > 0 ? round(((int) ($returns[$city] ?? 0)) / $r->delivered, 4) : null,
                'growth' => $pv !== null && (float) $pv->value > 0 ? round(($value - (float) $pv->value) / (float) $pv->value * 100, 1) : null,
            ]);
        })->sortByDesc('value')->values();
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function delivery(): array
    {
        $areas = $this->areas();

        return ['tiles' => [
            $this->tile('Delivery areas with orders', $areas->where('orders', '>', 0)->count(), 'count'),
            $this->tile('Orders', $areas->sum('orders'), 'count'),
            $this->tile('Units', $areas->sum('units'), 'count'),
            $this->tile('Sales value', $areas->sum('value'), 'money', null, ['metric' => 'gmv']),
        ], 'blocks' => [
            $this->note('Areas are the delivery city typed on each order. Capital letters and spaces are ignored, so "kampala" and "Kampala" are one area; different spellings of a name are still separate, and orders with no city are kept as Not recorded. The district a customer pinned at checkout is a separate, optional record and is shown under Compare the four locations.', 'info', 'Actual delivery locations'),
            $this->bars('Sales value by delivery area', 'money', $areas->take(12)->map(fn ($r): array => ['label' => $r['label'], 'value' => $r['value'], 'note' => $r['orders'].' orders'])->all()),
            $this->table('Delivery areas', [
                $this->col('label', 'Delivery area'), $this->col('orders', 'Orders', 'count'), $this->col('units', 'Units', 'count'), $this->col('value', 'Value', 'money'), $this->col('buyers', 'Buyers', 'count'), $this->col('suppliers', 'Suppliers', 'count'),
                $this->col('category', 'Leading category'), $this->col('delivered_rate', 'Delivered', 'percent'), $this->col('hours', 'Hours to deliver', 'decimal'), $this->col('cancel_rate', 'Cancelled', 'percent'), $this->col('return_rate', 'Returned', 'percent'), $this->col('growth', 'Change', 'delta'),
            ], $areas->all(), 'Hours to deliver run from dispatch to delivery where both were recorded.'),
        ]];
    }

    /**
     * Where customers were when they chose to share their device location, and where their browsing sessions were. Areas only:
     * coordinates are never read here. A capture the place name could not be found for stays "Not resolved".
     *
     * @return array<string, array<string, int|string>>
     */
    private function placeRows(): array
    {
        $p = $this->period;
        $key = fn (string $col): string => "lower(trim(coalesce({$col}, '')))";
        $rows = [];
        $add = function (string $metric, $result) use (&$rows): void {
            foreach ($result as $r) {
                $k = (string) $r->k;
                $rows[$k] ??= ['label' => $k !== '' ? mb_convert_case($k, MB_CASE_TITLE) : 'Not resolved', 'people' => 0, 'captures' => 0, 'sessions' => 0, 'visitors' => 0, 'pins' => 0, 'orders' => 0, 'customers' => 0, 'shops' => 0];
                $rows[$k][$metric] = (int) $r->n;
            }
        };

        $captures = DB::table('customer_locations')->where('kind', 'current')->where('captured_at', '>=', $p->utcFrom())->where('captured_at', '<', $p->utcTo())
            ->select(Sql::raw($key('district').' as k, count(*) as n, count(distinct visitor_id) as v'))->groupBy(Sql::raw('k'))->get();
        $add('captures', $captures);
        foreach ($captures as $r) {
            $rows[(string) $r->k]['people'] = (int) $r->v;
        }

        $sessions = DB::table('analytics_sessions')->where('is_internal', false)->where('started_at', '>=', $p->utcFrom())->where('started_at', '<', $p->utcTo())
            ->select(Sql::raw($key('district').' as k, count(*) as n, count(distinct visitor_id) as v'))->groupBy(Sql::raw('k'))->get();
        $add('sessions', $sessions);
        foreach ($sessions as $r) {
            $rows[(string) $r->k]['visitors'] = (int) $r->v;
        }

        $add('pins', DB::table('orders')->whereNotNull('delivery_location_source')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->whereNotIn('status', ['pending_payment', 'cancelled'])
            ->select(Sql::raw($key('delivery_district').' as k, count(*) as n'))->groupBy(Sql::raw('k'))->get());
        $add('orders', DB::table('orders')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->whereNotIn('status', ['pending_payment', 'cancelled'])
            ->select(Sql::raw($key('shipping_city').' as k, count(*) as n'))->groupBy(Sql::raw('k'))->get());
        $add('customers', DB::table('user_addresses as a')->join('users as u', 'u.id', '=', 'a.user_id')->where('a.is_default', true)->where('u.role', 'customer')
            ->select(Sql::raw($key('a.district').' as k, count(*) as n'))->groupBy(Sql::raw('k'))->get());
        $add('shops', DB::table('seller_profiles')->select(Sql::raw($key('district').' as k, count(*) as n'))->groupBy(Sql::raw('k'))->get());

        return $rows;
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function current(): array
    {
        $rows = collect($this->placeRows())->filter(fn (array $r): bool => $r['people'] > 0 || $r['visitors'] > 0)->sortByDesc(fn (array $r): int => (int) $r['visitors'] + (int) $r['people'])->values();
        $named = $rows->filter(fn (array $r): bool => $r['label'] !== 'Not resolved');
        $captured = (int) DB::table('customer_locations')->where('kind', 'current')->where('captured_at', '>=', $this->period->utcFrom())->where('captured_at', '<', $this->period->utcTo())->distinct()->count('visitor_id');
        $sessions = (int) DB::table('analytics_sessions')->where('is_internal', false)->where('started_at', '>=', $this->period->utcFrom())->where('started_at', '<', $this->period->utcTo())->count();
        $located = (int) $rows->sum('sessions') - (int) ($rows->firstWhere('label', 'Not resolved')['sessions'] ?? 0);

        return ['tiles' => [
            $this->tile('People who shared their location', $captured, 'count', null, ['hint' => 'Only people who chose to. It is a sample, not every visitor.']),
            $this->tile('Areas named', $named->count(), 'count'),
            $this->tile('Sessions with a known area', $sessions > 0 ? round($located / $sessions, 4) : null, 'percent', null, ['hint' => 'Share of sessions in the period whose area is known.']),
        ], 'blocks' => [
            $this->note('This is where customers were when they allowed Aire to read their device location, shown as areas only. Exact coordinates are not shown anywhere in Aire BI and are deleted after the retention period. It is not the delivery destination, and not the address a customer registered. People who did not share are not counted, so a district with no row may simply have no one who shared. "Not resolved" means a location was shared but no place name could be found; the place is never guessed.', 'info', 'Customer current location'),
            $this->bars('People who shared, by area', 'count', $named->take(12)->map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['people'], 'note' => $r['sessions'].' sessions'])->all()),
            $this->table('Current location by area', [$this->col('label', 'Area'), $this->col('people', 'People who shared', 'count'), $this->col('captures', 'Captures', 'count'), $this->col('visitors', 'Visitors in those sessions', 'count'), $this->col('sessions', 'Sessions', 'count')], $rows->all(), 'Visitors and sessions are counted in the area where the location was shared during that session.'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function compare(): array
    {
        $rows = collect($this->placeRows())->sortByDesc(fn (array $r): int => (int) $r['orders'] + (int) $r['customers'] + (int) $r['visitors'] + (int) $r['shops'] + (int) $r['pins'])->values();

        return ['tiles' => [
            $this->tile('Areas across all four', $rows->count(), 'count'),
        ], 'blocks' => [
            $this->note('The four kinds of place are separate and are shown side by side, never merged. Current location is where a customer chose to share their device position. Registered location is the default address a customer saved. Delivery is where an order was sent: the pinned district where the customer pinned one, and the delivery city typed on every order. Business is where a shop registered. Spellings differ between kinds (a delivery "city" is not a "district"), so rows match only where the names match exactly.', 'info', 'How to read this'),
            $this->table('All four locations by area', [
                $this->col('label', 'Area'), $this->col('people', 'Shared location (people)', 'count'), $this->col('customers', 'Registered customers', 'count'),
                $this->col('pins', 'Orders pinned there', 'count'), $this->col('orders', 'Orders by delivery city', 'count'), $this->col('shops', 'Registered shops', 'count'),
            ], $rows->all()),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function people(): array
    {
        $p = $this->period;
        $districts = DB::table('user_addresses as a')->join('users as u', 'u.id', '=', 'a.user_id')->where('a.is_default', true)->where('u.role', 'customer')
            ->selectRaw("coalesce(a.district, 'Not stated') as d, count(*) as customers, sum(case when u.created_at >= ? and u.created_at < ? then 1 else 0 end) as new_customers", [$p->utcFrom(), $p->utcTo()])->groupBy('a.district')->orderByDesc('customers')->get();
        $requests = DB::table('sourcing_requests as r')->join('user_addresses as a', fn ($j) => $j->on('a.user_id', '=', 'r.buyer_id')->where('a.is_default', true))
            ->where('r.created_at', '>=', $p->utcFrom())->where('r.created_at', '<', $p->utcTo())
            ->selectRaw("coalesce(a.district, 'Not stated') as d, count(*) as n, sum(case when not exists (select 1 from request_offers o where o.sourcing_request_id = r.id) then 1 else 0 end) as none")->groupBy('a.district')->get()->keyBy('d');
        $withAddress = DB::table('user_addresses')->where('is_default', true)->distinct()->count('user_id');
        $customers = DB::table('users')->where('role', 'customer')->count();

        return ['tiles' => [
            $this->tile('Customers with a saved address', $withAddress, 'count', null, ['hint' => 'Only these can be placed in a district.']),
            $this->tile('Customers without one', max(0, $customers - $withAddress), 'count', null, ['hint' => 'Location unknown; never guessed.']),
        ], 'blocks' => [
            $this->note('Registered locations are the default address a customer saved. They show where customers say they live, not where an order was delivered.', 'info', 'Registered locations'),
            $this->table('Customers and requests by district', [$this->col('label', 'District'), $this->col('customers', 'Customers', 'count'), $this->col('new_customers', 'New in period', 'count'), $this->col('requests', 'Product requests', 'count'), $this->col('none', 'Requests with no offer', 'count')],
                $districts->map(fn ($r): array => ['label' => $r->d, 'customers' => (int) $r->customers, 'new_customers' => (int) $r->new_customers, 'requests' => (int) ($requests->get($r->d)->n ?? 0), 'none' => (int) ($requests->get($r->d)->none ?? 0)])->all()),
            $this->unavailable('Searches and visits by area', 'A visit or search carries no location, so these cannot be mapped.'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function businesses(): array
    {
        $shops = DB::table('seller_profiles')->selectRaw("coalesce(district, 'Not stated') as d, count(*) as n")->groupBy('district')->pluck('n', 'd');
        $brokers = DB::table('broker_profiles')->selectRaw("coalesce(district, 'Not stated') as d, count(*) as n")->groupBy('district')->pluck('n', 'd');
        $cats = DB::table('seller_profiles')->selectRaw("coalesce(district, 'Not stated') as d, coalesce(category, 'Not stated') as c, count(*) as n")->groupBy('district', 'category')->get()->groupBy('d')
            ->map(fn ($g) => $g->sortByDesc('n')->take(3)->map(fn ($r) => $r->c.' ('.$r->n.')')->implode(', '));
        $points = DB::table('seller_profiles')->whereNotNull('latitude')->whereNotNull('longitude')->get(['business_name', 'latitude', 'longitude', 'district']);
        $rows = $shops->keys()->merge($brokers->keys())->unique()->map(fn (string $d): array => ['label' => $d, 'suppliers' => (int) ($shops[$d] ?? 0), 'brokers' => (int) ($brokers[$d] ?? 0), 'categories' => $cats[$d] ?? '—'])->sortByDesc('suppliers')->values();

        return ['tiles' => [
            $this->tile('Shops', (int) $shops->sum(), 'count'),
            $this->tile('Broker profiles', (int) $brokers->sum(), 'count'),
            $this->tile('Shops with map coordinates', $points->count(), 'count'),
        ], 'blocks' => [
            $this->note('Business locations are what the business registered. A shop can sell far from where it is based.', 'info', 'Registered business locations'),
            $this->table('Businesses by district', [$this->col('label', 'District'), $this->col('suppliers', 'Shops', 'count'), $this->col('brokers', 'Brokers', 'count'), $this->col('categories', 'Registered categories')], $rows->all()),
            ['type' => 'points', 'title' => 'Shops with a recorded position', 'points' => $points->map(fn ($r): array => ['label' => $r->business_name, 'lat' => (float) $r->latitude, 'lng' => (float) $r->longitude, 'note' => $r->district])->all(), 'note' => 'Drawn on a plain outline grid of Uganda; no map service is used. Positions are those the shops entered.'],
        ]];
    }

    /**
     * What customers in the chosen delivery areas buy, and what they ask for. Choose one area or several to compare; with none
     * chosen, the whole marketplace is shown. Products and categories are the ones ordered; requests are by the district on the
     * requesting customer's saved address, which is a different place and is labelled as such.
     *
     * @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>}
     */
    private function demand(): array
    {
        $p = $this->period;
        $f = $this->filters;
        $areas = $this->areas();
        $categories = Breakdown::run('category', $p, $f, 'confirmed');
        $products = array_slice(Breakdown::run('product', $p, $f, 'confirmed'), 0, 15);
        $chosen = $f->has('city') ? implode(', ', $f->get('city')) : 'all delivery areas';
        $asked = DB::table('sourcing_requests as r')->leftJoin('user_addresses as a', fn ($j) => $j->on('a.user_id', '=', 'r.buyer_id')->where('a.is_default', true))
            ->where('r.created_at', '>=', $p->utcFrom())->where('r.created_at', '<', $p->utcTo())
            ->selectRaw("coalesce(a.district, 'Not stated') as d, count(*) as n, sum(case when not exists (select 1 from request_offers o where o.sourcing_request_id = r.id) then 1 else 0 end) as none")
            ->groupBy(Sql::raw('d'))->orderByDesc('n')->get();

        $blocks = [
            $this->note('Orders are placed by delivery area ('.$chosen.'). Use the Delivery area filter to pick one area or compare several. Product requests are grouped by the district saved on the customer\'s address, so they describe where customers live, not where goods went.', 'info', 'Where this comes from'),
            $this->bars('Categories ordered in '.$chosen, 'money', array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['value'], 'note' => $r['orders'].' orders'], array_slice($categories, 0, 12))),
            $this->bars('Products ordered in '.$chosen, 'money', array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['value'], 'note' => $r['orders'].' orders'], $products)),
            $this->table('Delivery areas compared', [$this->col('label', 'Delivery area'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Value', 'money'), $this->col('category', 'Leading category'), $this->col('suppliers', 'Suppliers', 'count'), $this->col('growth', 'Change', 'delta')], $areas->all(), 'Each area is its own row; choose several in the filter to compare them side by side.'),
            $this->table('Product requests by customer district', [$this->col('label', 'District (saved address)'), $this->col('n', 'Requests', 'count'), $this->col('none', 'With no offer', 'count')], $asked->map(fn ($r): array => ['label' => (string) $r->d, 'n' => (int) $r->n, 'none' => (int) $r->none])->all(), 'Requests with no offer are demand the marketplace has not yet met.'),
        ];

        return ['tiles' => [
            $this->tile('Delivery areas with orders', $areas->where('orders', '>', 0)->count(), 'count'),
            $this->tile('Orders', $areas->sum('orders'), 'count'),
            $this->tile('Sales value', $areas->sum('value'), 'money', null, ['metric' => 'gmv']),
        ], 'blocks' => $blocks];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function signals(): array
    {
        $areas = $this->areas();
        $min = Settings::int('unmet_demand_min');
        $grow = Settings::int('growth_threshold');
        $sections = [
            ['Demand rising', fn ($r) => ($r['growth'] ?? 0) >= $grow && $r['orders'] >= 3, "Sales up {$grow}% or more with at least three orders."],
            ['Few suppliers serving it', fn ($r) => $r['orders'] >= $min && $r['suppliers'] <= 1, 'At least '.$min.' orders delivered into the area, all fulfilled by one supplier.'],
            ['Delivery problems', fn ($r) => $r['orders'] + 0 >= 3 && (($r['cancel_rate'] ?? 0) >= 0.3 || ($r['delivered_rate'] ?? 1) < 0.5), 'Three or more orders and 30% cancelled, or under half delivered so far.'],
        ];

        $blocks = [];

        foreach ($sections as [$name, $test, $why]) {
            $hit = $areas->filter(fn ($r) => $test($r))->map(fn ($r): array => ['label' => $r['label'], 'orders' => $r['orders'], 'value' => $r['value'], 'suppliers' => $r['suppliers'], 'cancel_rate' => $r['cancel_rate'], 'delivered_rate' => $r['delivered_rate'], 'growth' => $r['growth']])->values()->all();
            $blocks[] = $this->table($name, [$this->col('label', 'Delivery area'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Value', 'money'), $this->col('suppliers', 'Suppliers', 'count'), $this->col('cancel_rate', 'Cancelled', 'percent'), $this->col('delivered_rate', 'Delivered', 'percent'), $this->col('growth', 'Change', 'delta')], $hit, 'Rule: '.$why);
        }

        $customers = DB::table('user_addresses as a')->join('users as u', 'u.id', '=', 'a.user_id')->where('a.is_default', true)->where('u.role', 'customer')->whereNotNull('a.district')->selectRaw('a.district as d, count(*) as n')->groupBy('a.district')->pluck('n', 'd');
        $shops = DB::table('seller_profiles')->whereNotNull('district')->selectRaw('district as d, count(*) as n')->groupBy('district')->pluck('n', 'd');
        $onboard = $customers->filter(fn ($n, $d) => $n >= $min && ($shops[$d] ?? 0) <= 1)->map(fn ($n, $d): array => ['label' => $d, 'customers' => (int) $n, 'shops' => (int) ($shops[$d] ?? 0)])->values()->all();
        $blocks[] = $this->table('Onboarding opportunities', [$this->col('label', 'District'), $this->col('customers', 'Customers', 'count'), $this->col('shops', 'Registered shops', 'count')], $onboard, 'Rule: at least '.$min.' customers with a saved address in the district and at most one registered shop there. Districts are the registered ones, which may be spelled differently from delivery cities.');

        return ['tiles' => [], 'blocks' => $blocks];
    }
}
