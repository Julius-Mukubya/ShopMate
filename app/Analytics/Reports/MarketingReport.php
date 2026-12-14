<?php

namespace App\Analytics\Reports;

use App\Analytics\Identity;
use App\Analytics\Settings;
use App\Analytics\Sql;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class MarketingReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'marketing', 'label' => 'Marketing and Traffic Intelligence', 'description' => 'Where visitors and customers come from, and what each source and campaign brings in.',
            'filters' => ['channel', 'campaign', 'device', 'referrer'],
            'views' => ['sources' => 'Traffic sources', 'acquisition' => 'Customer acquisition', 'campaigns' => 'Campaigns and spend', 'traders' => 'Trader referral links', 'homepage' => 'Banners, campaigns and homepage', 'rules' => 'Attribution rules'],
            'basis' => false, 'granularity' => true,
        ];
    }

    protected function build(): array
    {
        if (! $this->hasBehaviour() && $this->view() !== 'rules') {
            $orders = DB::table('analytics_attributions')->count();

            return ['tiles' => [], 'blocks' => [$this->unavailable('Traffic and attribution', 'No visits have been recorded yet'.($orders === 0 ? '' : ', and orders placed before tracking began have no source').'. Once the storefront is visited, sources appear here. Add UTM links (utm_source, utm_medium, utm_campaign) to anything you share.')]];
        }

        return match ($this->view()) {
            'campaigns' => $this->campaigns(),
            'acquisition' => $this->acquisition(),
            'traders' => $this->traders(),
            'homepage' => $this->homepage(),
            'rules' => $this->rules(),
            default => $this->sources(),
        };
    }

    private function sessions(bool $compare = false): Builder
    {
        $p = $this->period;
        $f = $this->filters;

        return DB::table('analytics_sessions as s')->where('s.is_internal', false)
            ->where('s.started_at', '>=', $compare ? $p->compareUtcFrom() : $p->utcFrom())->where('s.started_at', '<', $compare ? $p->compareUtcTo() : $p->utcTo())
            ->when($f->has('channel'), fn ($q) => $q->whereIn('s.source', $f->get('channel')))
            ->when($f->has('campaign'), fn ($q) => $q->whereIn('s.campaign', $f->get('campaign')))
            ->when($f->has('device'), fn ($q) => $q->whereIn('s.device', $f->get('device')))
            ->when($f->has('referrer'), fn ($q) => $q->whereIn('s.medium', $f->get('referrer')));
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function sources(): array
    {
        $p = $this->period;
        $cmp = $p->hasCompare();
        $sessions = $this->sessions()->count();
        $visitors = (int) $this->sessions()->distinct()->count('s.visitor_id');
        $newV = $this->sessions()->where('s.is_new_visitor', true)->count();
        $events = fn (string $name) => DB::table('analytics_events as e')->joinSub($this->sessions()->select('s.session_id'), 's', 's.session_id', '=', 'e.session_id')->where('e.name', $name)->where('e.is_internal', false);
        $attr = DB::table('analytics_attributions as a')->join('orders as o', 'o.id', '=', 'a.order_id')->where('a.placed_at', '>=', $p->utcFrom())->where('a.placed_at', '<', $p->utcTo())
            ->when($this->filters->has('channel'), fn ($q) => $q->whereIn('a.last_source', $this->filters->get('channel')))
            ->when($this->filters->has('campaign'), fn ($q) => $q->whereIn('a.last_campaign', $this->filters->get('campaign')))
            ->when($this->filters->has('device'), fn ($q) => $q->whereIn('a.device', $this->filters->get('device')));
        $ordersAll = (clone $attr)->count();
        $confirmed = (clone $attr)->whereNotIn('o.status', ['pending_payment', 'cancelled']);

        $tiles = [
            $this->tile('Visits', $sessions, 'count', $cmp ? $this->sessions(true)->count() : null),
            $this->tile('Unique visitors', $visitors, 'count', $cmp ? (int) $this->sessions(true)->distinct()->count('s.visitor_id') : null, ['metric' => 'unique_visitors', 'hint' => 'Browsers over the whole period, not a sum of daily counts.']),
            $this->tile('New visitors', $newV, 'count'),
            $this->tile('Registrations', (int) DB::table('analytics_events as e')->joinSub($this->sessions()->select('s.session_id'), 's', 's.session_id', '=', 'e.session_id')->where('e.name', 'registration')->count(), 'count'),
            $this->tile('Product views', $events('product_view')->count(), 'count'),
            $this->tile('Shop views', $events('shop_view')->count(), 'count'),
            $this->tile('Cart additions', $events('cart_add')->count(), 'count'),
            $this->tile('Orders placed', $ordersAll, 'count', null, ['hint' => 'Orders that carry a recorded source.']),
            $this->tile('Orders delivered', (clone $attr)->where('o.status', 'delivered')->count(), 'count'),
            $this->tile('Sales value', (float) (clone $confirmed)->sum('o.gross_amount'), 'money', null, ['metric' => 'gmv']),
            $this->tile('Visits that ordered', $sessions > 0 ? $this->rate((int) DB::table('analytics_attributions as a')->joinSub($this->sessions()->select('s.session_id'), 's', 's.session_id', '=', 'a.session_id')->distinct()->count('a.session_id'), $sessions) : null, 'percent', null, ['metric' => 'conversion_rate']),
            $this->tile('Returning customers', (clone $attr)->where('a.is_new_customer', false)->count(), 'count', null, ['hint' => 'Orders from customers who had bought before.']),
        ];

        $bySource = $this->sessions()->selectRaw('s.source as k, count(*) as sessions, count(distinct s.visitor_id) as visitors, sum(case when s.is_new_visitor then 1 else 0 end) as new_visitors')->groupBy('s.source')->get()->keyBy('k');
        $evBySource = fn (string $name) => DB::table('analytics_events as e')->joinSub($this->sessions()->select('s.session_id', 's.source'), 's', 's.session_id', '=', 'e.session_id')->where('e.name', $name)->where('e.is_internal', false)->selectRaw('s.source as k, count(*) as n')->groupBy('s.source')->pluck('n', 'k');
        $reg = $evBySource('registration');
        $pv = $evBySource('product_view');
        $sv = $evBySource('shop_view');
        $cart = $evBySource('cart_add');
        $last = (clone $attr)->selectRaw("a.last_source as k, count(*) as n, sum(case when o.status = 'delivered' then 1 else 0 end) as delivered, sum(case when o.status not in ('pending_payment','cancelled') then o.gross_amount else 0 end) as value, sum(case when a.is_new_customer then 1 else 0 end) as new_c")->groupBy('a.last_source')->get()->keyBy('k');
        $first = (clone $attr)->selectRaw('a.first_source as k, count(*) as n')->groupBy('a.first_source')->pluck('n', 'k');

        $rows = $bySource->keys()->merge($last->keys())->unique()->map(function (string $k) use ($bySource, $reg, $pv, $sv, $cart, $last, $first): array {
            $s = $bySource->get($k);
            $l = $last->get($k);
            $n = (int) ($s->sessions ?? 0);

            return [
                'label' => Identity::label($k), 'sessions' => $n, 'visitors' => (int) ($s->visitors ?? 0), 'new_visitors' => (int) ($s->new_visitors ?? 0),
                'registrations' => (int) ($reg[$k] ?? 0), 'product_views' => (int) ($pv[$k] ?? 0), 'shop_views' => (int) ($sv[$k] ?? 0), 'cart' => (int) ($cart[$k] ?? 0),
                'orders_first' => (int) ($first[$k] ?? 0), 'orders_last' => (int) ($l->n ?? 0), 'delivered' => (int) ($l->delivered ?? 0), 'value' => (float) ($l->value ?? 0), 'new_customers' => (int) ($l->new_c ?? 0),
                'rate' => $n > 0 ? round(((int) ($l->n ?? 0)) / $n, 4) : null,
            ];
        })->sortByDesc('sessions')->values();

        $series = $this->sessions()->addSelect(Sql::raw(Sql::day('s.started_at')->getValue(DB::connection()->getQueryGrammar()).' as d, count(*) as v'))->groupBy('d')->pluck('v', 'd')->map(fn ($v): float => (float) $v)->all();
        $seriesPrev = $cmp ? $this->sessions(true)->addSelect(Sql::raw(Sql::day('s.started_at')->getValue(DB::connection()->getQueryGrammar()).' as d, count(*) as v'))->groupBy('d')->pluck('v', 'd')->map(fn ($v): float => (float) $v)->all() : null;

        return ['tiles' => $tiles, 'blocks' => [
            $this->seriesBlock('Visits', 'count', $this->series($series, $seriesPrev), 'A visit is a session: it ends after '.Settings::int('session_minutes').' minutes without activity.'),
            $this->bars('Visits by source', 'count', $rows->take(10)->map(fn ($r): array => ['label' => $r['label'], 'value' => $r['sessions'], 'note' => $r['orders_last'].' orders'])->all()),
            $this->table('Traffic sources', [
                $this->col('label', 'Source'), $this->col('sessions', 'Visits', 'count'), $this->col('visitors', 'Visitors', 'count'), $this->col('new_visitors', 'New visitors', 'count'), $this->col('registrations', 'Registrations', 'count'),
                $this->col('product_views', 'Product views', 'count'), $this->col('shop_views', 'Shop views', 'count'), $this->col('cart', 'Cart adds', 'count'),
                $this->col('orders_first', 'Orders (first touch)', 'count'), $this->col('orders_last', 'Orders (last touch)', 'count'), $this->col('delivered', 'Delivered (last touch)', 'count'), $this->col('new_customers', 'New customers (last touch)', 'count'),
                $this->col('value', 'Sales value (last touch)', 'money'), $this->col('rate', 'Orders per visit', 'percent'),
            ], $rows->all(), 'Visits and visitors are counted per source; a visitor who arrived from two sources appears in both rows, so these columns are not added to make a total. Orders carry both a first-touch and a last-touch source. Direct visits never replace a known earlier source. See Attribution rules.'),
        ]];
    }

    /**
     * Which sources bring customers who place their first order, and what they cost. A cost per new customer appears only for a
     * source with recorded spend; no spend is estimated.
     *
     * @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>}
     */
    private function acquisition(): array
    {
        $p = $this->period;
        $attr = fn () => DB::table('analytics_attributions as a')->where('a.placed_at', '>=', $p->utcFrom())->where('a.placed_at', '<', $p->utcTo())
            ->when($this->filters->has('channel'), fn ($q) => $q->whereIn('a.first_source', $this->filters->get('channel')))
            ->when($this->filters->has('device'), fn ($q) => $q->whereIn('a.device', $this->filters->get('device')));
        $first = $attr()->where('a.is_new_customer', true)->selectRaw('a.first_source as k, count(*) as n')->groupBy('a.first_source')->pluck('n', 'k');
        $repeat = $attr()->where('a.is_new_customer', false)->selectRaw('a.last_source as k, count(*) as n')->groupBy('a.last_source')->pluck('n', 'k');
        $registered = DB::table('analytics_events as e')->joinSub($this->sessions()->select('s.session_id', 's.source'), 's', 's.session_id', '=', 'e.session_id')->where('e.name', 'registration')->where('e.is_internal', false)
            ->selectRaw('s.source as k, count(*) as n')->groupBy('s.source')->pluck('n', 'k');
        $spend = DB::table('analytics_marketing_spend')->where('spent_on', '>=', $p->from->toDateString())->where('spent_on', '<=', $p->to->toDateString())->selectRaw('source, sum(amount) as amount')->groupBy('source')->pluck('amount', 'source');

        $rows = $first->keys()->merge($registered->keys())->merge($repeat->keys())->unique()->map(function (string $k) use ($first, $repeat, $registered, $spend): array {
            $new = (int) ($first[$k] ?? 0);
            $amount = $spend->get($k);

            return ['label' => Identity::label($k), 'new_customers' => $new, 'registrations' => (int) ($registered[$k] ?? 0), 'returning' => (int) ($repeat[$k] ?? 0), 'spend' => $amount !== null ? (float) $amount : null, 'cac' => $amount !== null && $new > 0 ? round((float) $amount / $new, 0) : null];
        })->sortByDesc('new_customers')->values();

        return ['tiles' => [
            $this->tile('New customers (first order)', (int) $first->sum(), 'count', null, ['headline' => true, 'hint' => 'Customers whose first purchase fell in the period, by the source that first brought them.']),
            $this->tile('Registrations from tracked visits', (int) $registered->sum(), 'count'),
            $this->tile('Returning-customer orders', (int) $repeat->sum(), 'count'),
            $this->tile('Spend recorded', $spend->isEmpty() ? null : (float) $spend->sum(), 'money', null, ['note' => $spend->isEmpty() ? 'none entered' : null]),
        ], 'blocks' => [
            $this->bars('New customers by first source', 'count', $rows->filter(fn ($r) => $r['new_customers'] > 0)->take(10)->map(fn ($r): array => ['label' => $r['label'], 'value' => $r['new_customers']])->values()->all(), 'First-touch attribution. Orders placed before tracking began have no source and are not counted.'),
            $this->table('Customer acquisition by source', [$this->col('label', 'Source'), $this->col('new_customers', 'New customers', 'count'), $this->col('registrations', 'Registrations', 'count'), $this->col('returning', 'Returning-customer orders (last touch)', 'count'), $this->col('spend', 'Spend recorded', 'money'), $this->col('cac', 'Cost per new customer', 'money')], $rows->all(),
                'Cost per new customer appears only where spend was recorded for that source. Spend is entered by staff; ad platforms are not connected. Registrations and first orders are different events and are not added together.'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function campaigns(): array
    {
        $p = $this->period;
        $rows = $this->sessions()->whereNotNull('s.campaign')->selectRaw('s.source as src, s.campaign as camp, count(*) as sessions, count(distinct s.visitor_id) as visitors')->groupBy('s.source', 's.campaign')->get();
        $orders = DB::table('analytics_attributions as a')->join('orders as o', 'o.id', '=', 'a.order_id')->where('a.placed_at', '>=', $p->utcFrom())->where('a.placed_at', '<', $p->utcTo())->whereNotNull('a.last_campaign')
            ->selectRaw("a.last_source as src, a.last_campaign as camp, count(*) as n, sum(case when o.status not in ('pending_payment','cancelled') then o.gross_amount else 0 end) as value")->groupBy('a.last_source', 'a.last_campaign')->get()->keyBy(fn ($r) => $r->src.'|'.$r->camp);
        $newFirst = DB::table('analytics_attributions as a')->where('a.placed_at', '>=', $p->utcFrom())->where('a.placed_at', '<', $p->utcTo())->where('a.is_new_customer', true)->whereNotNull('a.first_campaign')
            ->selectRaw('a.first_source as src, a.first_campaign as camp, count(*) as n')->groupBy('a.first_source', 'a.first_campaign')->get()->keyBy(fn ($r) => $r->src.'|'.$r->camp);
        $spend = DB::table('analytics_marketing_spend')->where('spent_on', '>=', $p->from->toDateString())->where('spent_on', '<=', $p->to->toDateString())->selectRaw('source, campaign, sum(amount) as amount')->groupBy('source', 'campaign')->get()->keyBy(fn ($r) => $r->source.'|'.$r->campaign);

        $keys = $rows->map(fn ($r) => $r->src.'|'.$r->camp)->merge($spend->keys())->unique();
        $table = $keys->map(function (string $k) use ($rows, $orders, $newFirst, $spend): array {
            [$src, $camp] = explode('|', $k, 2);
            $s = $rows->first(fn ($r) => $r->src.'|'.$r->camp === $k);
            $o = $orders->get($k);
            $amount = $spend->get($k)?->amount;
            $n = (int) ($o->n ?? 0);
            $value = (float) ($o->value ?? 0);
            $new = (int) ($newFirst->get($k)->n ?? 0);

            return [
                'campaign' => $camp !== '' ? $camp : '(whole source)', 'source' => Identity::label($src), 'sessions' => (int) ($s->sessions ?? 0), 'visitors' => (int) ($s->visitors ?? 0),
                'orders' => $n, 'value' => $value, 'spend' => $amount !== null ? (float) $amount : null,
                'cac' => $amount !== null && $new > 0 ? round((float) $amount / $new, 0) : null,
                'cpo' => $amount !== null && $n > 0 ? round((float) $amount / $n, 0) : null,
                'roas' => $amount !== null && (float) $amount > 0 && $value > 0 ? round($value / (float) $amount, 2) : null,
            ];
        })->sortByDesc('sessions')->values();

        $list = DB::table('analytics_marketing_spend')->orderByDesc('spent_on')->orderByDesc('id')->limit(100)->get();

        return ['tiles' => [
            $this->tile('Campaigns with visits', $rows->count(), 'count'),
            $this->tile('Spend recorded', (float) $spend->sum('amount'), 'money', null, ['hint' => 'Only what staff have entered below. Ad platforms are not connected.']),
            $this->tile('Orders from campaigns', (int) $orders->sum('n'), 'count'),
            $this->tile('Campaign sales value', (float) $orders->sum('value'), 'money'),
        ], 'blocks' => [
            $this->table('Campaign performance', [$this->col('campaign', 'Campaign'), $this->col('source', 'Source'), $this->col('sessions', 'Visits', 'count'), $this->col('visitors', 'Visitors', 'count'), $this->col('orders', 'Orders (last touch)', 'count'), $this->col('value', 'Sales value', 'money'), $this->col('spend', 'Spend', 'money'), $this->col('cac', 'Cost per new customer', 'money'), $this->col('cpo', 'Cost per order', 'money'), $this->col('roas', 'Revenue per UGX spent', 'decimal')], $table->all(),
                'Cost per new customer, cost per order and revenue per shilling (ROAS) appear only where spend was recorded for that source and campaign. ROAS is merchandise value divided by spend: it is not profit.'),
            ['type' => 'spend', 'title' => 'Marketing spend recorded', 'rows' => $list->map(fn ($r): array => ['id' => (int) $r->id, 'source' => $r->source, 'campaign' => $r->campaign, 'spent_on' => $r->spent_on, 'amount' => (float) $r->amount, 'note' => $r->note])->all()],
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function traders(): array
    {
        $p = $this->period;
        $rows = $this->sessions()->where('s.source', 'trader_referral')->selectRaw('s.campaign as ref, count(*) as sessions, count(distinct s.visitor_id) as visitors')->groupBy('s.campaign')->get();
        $orders = DB::table('analytics_attributions as a')->join('orders as o', 'o.id', '=', 'a.order_id')->where('a.placed_at', '>=', $p->utcFrom())->where('a.placed_at', '<', $p->utcTo())->where('a.last_source', 'trader_referral')
            ->selectRaw("a.last_campaign as ref, count(*) as n, sum(case when o.status not in ('pending_payment','cancelled') then o.gross_amount else 0 end) as value")->groupBy('a.last_campaign')->get()->keyBy('ref');

        return ['tiles' => [
            $this->tile('Referral visits', (int) $rows->sum('sessions'), 'count'),
            $this->tile('Referral orders', (int) $orders->sum('n'), 'count'),
        ], 'blocks' => [
            $this->table('Trader referral links', [$this->col('ref', 'Referral code'), $this->col('sessions', 'Visits', 'count'), $this->col('visitors', 'Visitors', 'count'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Sales value', 'money')],
                $rows->map(fn ($r): array => ['ref' => $r->ref ?? '(none)', 'sessions' => (int) $r->sessions, 'visitors' => (int) $r->visitors, 'orders' => (int) ($orders->get($r->ref)->n ?? 0), 'value' => (float) ($orders->get($r->ref)->value ?? 0)])->sortByDesc('sessions')->values()->all(),
                'A link counts as a trader referral when it carries ?ref=<code>. The code is whatever the trader put in it: it is not checked against an account, and no commission is affected.'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function homepage(): array
    {
        $p = $this->period;
        $ev = fn () => DB::table('analytics_events')->where('is_internal', false)->where('occurred_at', '>=', $p->utcFrom())->where('occurred_at', '<', $p->utcTo());
        $banners = DB::table('banners')->get()->keyBy('id');

        $perBanner = $ev()->whereNotNull('banner_id')->selectRaw("banner_id, placement, device,
            sum(case when name='banner_impression' then 1 else 0 end) as imp, sum(case when name='banner_click' then 1 else 0 end) as clicks,
            count(distinct case when name='banner_impression' then session_id end) as imp_sessions")->groupBy('banner_id', 'placement', 'device')->get();

        $rows = $perBanner->groupBy('banner_id')->map(function ($g, $id) use ($banners): array {
            $b = $banners->get($id);
            $imp = (int) $g->sum('imp');
            $clicks = (int) $g->sum('clicks');

            return ['label' => $b->title ?? "Banner #{$id}", 'placement' => $b->placement ?? '—', 'impressions' => $imp, 'sessions' => (int) $g->sum('imp_sessions'), 'clicks' => $clicks, 'ctr' => $imp > 0 ? round($clicks / $imp, 4) : null];
        })->sortByDesc('impressions')->values();

        $place = $perBanner->groupBy('placement')->map(function ($g, $k): array {
            $imp = (int) $g->sum('imp');
            $c = (int) $g->sum('clicks');

            return ['label' => $k !== '' ? $k : 'Not stated', 'impressions' => $imp, 'clicks' => $c, 'ctr' => $imp > 0 ? round($c / $imp, 4) : null];
        })->sortByDesc('impressions')->values();
        $device = $perBanner->groupBy('device')->map(function ($g, $k): array {
            $imp = (int) $g->sum('imp');
            $c = (int) $g->sum('clicks');

            return ['label' => ucfirst((string) $k), 'impressions' => $imp, 'clicks' => $c, 'ctr' => $imp > 0 ? round($c / $imp, 4) : null];
        })->sortByDesc('impressions')->values();

        $campaigns = $ev()->whereNotNull('campaign_id')->selectRaw('campaign_id, count(*) as n, count(distinct session_id) as sessions')->groupBy('campaign_id')->get();
        $titles = DB::table('campaigns')->whereIn('id', $campaigns->pluck('campaign_id'))->pluck('title', 'id');
        $featured = $ev()->whereIn('name', ['product_impression', 'product_click'])->whereIn('placement', ['featured', 'carousel'])->selectRaw("placement, sum(case when name='product_impression' then 1 else 0 end) as imp, sum(case when name='product_click' then 1 else 0 end) as clicks")->groupBy('placement')->get();

        $imp = (int) $rows->sum('impressions');
        $clk = (int) $rows->sum('clicks');
        $cols = [$this->col('label', 'Item'), $this->col('impressions', 'Impressions', 'count'), $this->col('clicks', 'Clicks', 'count'), $this->col('ctr', 'Click-through', 'percent')];

        return ['tiles' => [
            $this->tile('Banner impressions', $imp, 'count', null, ['metric' => 'ctr', 'hint' => 'Counted when a banner is on screen, once per visit.']),
            $this->tile('Banner clicks', $clk, 'count'),
            $this->tile('Click-through rate', $this->rate($clk, $imp), 'percent', null, ['metric' => 'ctr']),
            $this->tile('Campaign cards seen or opened', (int) $campaigns->sum('n'), 'count'),
        ], 'blocks' => [
            $this->table('Banners', array_merge([$this->col('label', 'Banner'), $this->col('placement', 'Placement')], array_slice($cols, 1), [$this->col('sessions', 'Visits that saw it', 'count')]), $rows->all()),
            $this->table('By placement', $cols, $place->all()),
            $this->table('By device', $cols, $device->all()),
            $this->table('Campaigns', [$this->col('label', 'Campaign'), $this->col('n', 'Views and opens', 'count'), $this->col('sessions', 'Visits', 'count')], $campaigns->map(fn ($r): array => ['label' => $titles[$r->campaign_id] ?? "Campaign #{$r->campaign_id}", 'n' => (int) $r->n, 'sessions' => (int) $r->sessions])->sortByDesc('n')->values()->all()),
            $this->table('Featured products and the hero carousel', [$this->col('label', 'Place'), $this->col('impressions', 'Impressions', 'count'), $this->col('clicks', 'Clicks', 'count'), $this->col('ctr', 'Click-through', 'percent')], $featured->map(fn ($r): array => ['label' => $r->placement, 'impressions' => (int) $r->imp, 'clicks' => (int) $r->clicks, 'ctr' => $r->imp > 0 ? round($r->clicks / $r->imp, 4) : null])->all()),
            $this->unavailable('Orders and sales from banners and campaigns', 'Orders are not yet linked to the banner or campaign card that led to them, so carts, orders and sales per banner are unavailable. Links with utm_campaign appear under Campaigns and spend.'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function rules(): array
    {
        $w = Settings::int('attribution_days');

        return ['tiles' => [], 'blocks' => [
            $this->note("A visit's source is read from the first page of the session. A link with utm_source (and utm_medium, utm_campaign, utm_content, utm_term) is credited as written, lower-cased and cleaned. A link with ?ref=<code> is a trader referral. Otherwise the referring website is matched to WhatsApp, Facebook, Instagram, TikTok, Google or other search engines; any other website is \"Other websites\". A visit with no referrer is \"Direct or unattributed\". Nothing is guessed: if the browser does not say where a visitor came from, it stays direct.", 'info', 'How a visit is classified'),
            $this->note("When an order is placed it is stamped with two sources from the same browser's visits in the last {$w} days: the first-touch source (the earliest known source) and the last-touch source (the latest known source). Direct visits never replace a known source, so a customer who found Aire through a Facebook ad and later typed the address still counts for Facebook. With no earlier known source the order is direct. Orders placed before tracking began have no source and are left out of source tables.", 'info', 'First touch, last touch and the window'),
            $this->note('Spend is entered by staff under Campaigns and spend. Cost per new customer needs spend and at least one new customer from that source and campaign; revenue per shilling (ROAS) needs spend and sales. Both are shown as unavailable otherwise. ROAS is merchandise value over spend, not profit and not return on investment.', 'info', 'Spend and return'),
            $this->note('Banner and campaign impressions are counted in the browser when the item scrolls into view, once per visit. Search-engine and social-network referrers are only recognised when the browser sends them; some apps hide them, which shows as direct.', 'info', 'Limits'),
        ]];
    }
}
