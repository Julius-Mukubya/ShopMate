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
            'filters' => ['category', 'supplier', 'broker', 'payment_method', 'city', 'district', 'business_type'],
            'views' => ['delivery' => 'Delivery areas (orders)', 'people' => 'Customers and requests (registered)', 'businesses' => 'Businesses (registered locations)', 'demand' => 'Regional product demand', 'signals' => 'Where to act'],
            'basis' => false, 'granularity' => true,
        ];
    }

    protected function build(): array
    {
        return match ($this->view()) {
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
            ->where('orders.created_at', '>=', $p->utcFrom())->where('orders.created_at', '<', $p->utcTo())->limit(20000)->get(['orders.shipping_city as city', 'd.dispatched_at as a', 'd.delivered_at as b'])
            ->groupBy(fn ($r) => mb_strtolower(trim((string) $r->city)))->map(fn ($g) => round($g->avg(fn ($r) => max(0, strtotime((string) $r->b) - strtotime((string) $r->a)) / 3600), 1));

        $returns = DB::table('return_requests as r')->join('orders', 'orders.id', '=', 'r.order_id')->whereIn('r.status', ['approved', 'completed'])->where('orders.created_at', '>=', $p->utcFrom())->where('orders.created_at', '<', $p->utcTo())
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
            $this->note('Areas are the delivery city typed on each order. Capital letters and spaces are ignored, so "kampala" and "Kampala" are one area; different spellings of a name are still separate, and orders with no city are kept as Not recorded. Only the city is recorded at delivery, so district, division and town figures are not available for orders.', 'info', 'Actual delivery locations'),
            $this->bars('Sales value by delivery area', 'money', $areas->take(12)->map(fn ($r): array => ['label' => $r['label'], 'value' => $r['value'], 'note' => $r['orders'].' orders'])->all()),
            $this->table('Delivery areas', [
                $this->col('label', 'Delivery area'), $this->col('orders', 'Orders', 'count'), $this->col('units', 'Units', 'count'), $this->col('value', 'Value', 'money'), $this->col('buyers', 'Buyers', 'count'), $this->col('suppliers', 'Suppliers', 'count'),
                $this->col('category', 'Leading category'), $this->col('delivered_rate', 'Delivered', 'percent'), $this->col('hours', 'Hours to deliver', 'decimal'), $this->col('cancel_rate', 'Cancelled', 'percent'), $this->col('return_rate', 'Returned', 'percent'), $this->col('growth', 'Change', 'delta'),
            ], $areas->all(), 'Hours to deliver run from dispatch to delivery where both were recorded.'),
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
