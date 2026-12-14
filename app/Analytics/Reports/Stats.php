<?php

namespace App\Analytics\Reports;

use App\Analytics\Filters;
use App\Analytics\OrderQuery;
use App\Analytics\Period;
use App\Analytics\Settings;
use App\Analytics\Sql;
use App\Models\LedgerEntry;
use App\Services\LedgerService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Figures several modules share, so each is worked out once and means the same everywhere. */
final class Stats
{
    private const NOT_COUNTED = ['pending_payment', 'cancelled'];

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} */
    private static function span(Period $p, bool $compare): array
    {
        return $compare ? [$p->compareUtcFrom() ?? $p->utcFrom(), $p->compareUtcTo() ?? $p->utcTo()] : [$p->utcFrom(), $p->utcTo()];
    }

    /** Orders by confirmed buyers in a span (unfiltered by marketplace filters: customers are people, not products). */
    /** @return Collection<int|string, object> */
    public static function buyers(Period $p, bool $compare = false, ?Builder $scope = null): Collection
    {
        [$from, $to] = self::span($p, $compare);

        return DB::table('orders')->when($scope !== null, fn ($q) => $q->whereIn('buyer_id', $scope))->where('created_at', '>=', $from)->where('created_at', '<', $to)
            ->whereNotIn('status', self::NOT_COUNTED)->distinct()->pluck('buyer_id');
    }

    public static function newCustomers(Period $p, bool $compare = false, ?Builder $scope = null): int
    {
        [$from, $to] = self::span($p, $compare);

        return DB::table('users')->when($scope !== null, fn ($q) => $q->whereIn('users.id', $scope))->where('role', 'customer')->where('created_at', '>=', $from)->where('created_at', '<', $to)->count();
    }

    /**
     * Buyers in the span who also bought in the earlier span of the same length.
     *
     * @return array{prior: int, kept: int}
     */
    public static function retention(Period $p, bool $compare = false, ?Builder $scope = null): array
    {
        [$from, $to] = self::span($p, $compare);
        $length = $from->diffInSeconds($to);
        $priorFrom = $from->subSeconds($length);

        $prior = DB::table('orders')->when($scope !== null, fn ($q) => $q->whereIn('buyer_id', $scope))->where('created_at', '>=', $priorFrom)->where('created_at', '<', $from)
            ->whereNotIn('status', self::NOT_COUNTED)->distinct()->pluck('buyer_id');

        if ($prior->isEmpty()) {
            return ['prior' => 0, 'kept' => 0];
        }

        $kept = DB::table('orders')->where('created_at', '>=', $from)->where('created_at', '<', $to)
            ->whereNotIn('status', self::NOT_COUNTED)->whereIn('buyer_id', $prior->all())->distinct()->count('buyer_id');

        return ['prior' => $prior->count(), 'kept' => $kept];
    }

    /** Sessions that started in the span, public traffic only. */
    public static function sessions(Period $p, bool $compare = false): int
    {
        [$from, $to] = self::span($p, $compare);

        return DB::table('analytics_sessions')->where('is_internal', false)->where('started_at', '>=', $from)->where('started_at', '<', $to)->count();
    }

    public static function visitors(Period $p, bool $compare = false): int
    {
        [$from, $to] = self::span($p, $compare);

        return (int) DB::table('analytics_sessions')->where('is_internal', false)->where('started_at', '>=', $from)->where('started_at', '<', $to)->distinct()->count('visitor_id');
    }

    /** @return array{cancelled: int, placed: int} */
    public static function cancellation(Period $p, bool $compare = false): array
    {
        [$from, $to] = self::span($p, $compare);
        $row = DB::table('orders')->where('created_at', '>=', $from)->where('created_at', '<', $to)
            ->selectRaw("count(*) as n, sum(case when status = 'cancelled' then 1 else 0 end) as c")->first();

        return ['cancelled' => (int) ($row->c ?? 0), 'placed' => (int) ($row->n ?? 0)];
    }

    /** @return array{returned: int, delivered: int} */
    public static function returns(Period $p, bool $compare = false): array
    {
        [$from, $to] = self::span($p, $compare);
        $delivered = DB::table('orders')->where('created_at', '>=', $from)->where('created_at', '<', $to)->where('status', 'delivered')->count();
        $returned = DB::table('return_requests')->whereIn('status', ['approved', 'completed'])
            ->whereIn('order_id', DB::table('orders')->select('id')->where('created_at', '>=', $from)->where('created_at', '<', $to)->where('status', 'delivered'))
            ->distinct()->count('order_id');

        return ['returned' => $returned, 'delivered' => $delivered];
    }

    /**
     * Platform revenue recognised under the current finance rules (ledger), plus supplier and broker earnings.
     *
     * @return array{platform: float, supplier: float, broker: float}
     */
    public static function ledger(Period $p, bool $compare = false): array
    {
        [$from, $to] = self::span($p, $compare);
        $sum = function (string $account) use ($from, $to): float {
            $q = LedgerEntry::query()->where('account_type', $account)->where('created_at', '>=', $from)->where('created_at', '<', $to);

            return (float) LedgerService::heldByAire($q)->sum('amount');
        };

        return ['platform' => $sum('platform'), 'supplier' => $sum('supplier'), 'broker' => $sum('broker')];
    }

    /**
     * Cash collected: COD collected by the supplier, and online payments verified successful.
     *
     * @return array{cod: float, online: float}
     */
    public static function cash(Period $p, Filters $f, bool $compare = false): array
    {
        $base = fn (string $method) => OrderQuery::make($p, $f, $compare, 'placed')->where('orders.payment_status', 'successful')->where('orders.payment_method', $method);

        return ['cod' => (float) $base('cod')->sum('orders.gross_amount'), 'online' => (float) $base('online')->sum('orders.gross_amount')];
    }

    /**
     * The sales funnel, by session. A session reaches a stage if it has that stage's event on or after
     * the time it reached the stage before it, within the conversion window of the session start.
     * Alternative path: a "buy now" checkout skips the cart stage.
     *
     * @return list<array{key: string, label: string, sessions: int, rate: float|null, drop: float|null}>
     */
    public static function funnel(Period $p, Filters $f): array
    {
        $window = Settings::int('conversion_window_days');
        $stages = [
            ['visit', 'Marketplace visit'],
            ['discover', 'Product discovery'],
            ['view', 'Product detail view'],
            ['interest', 'Wishlist or cart interaction'],
            ['cart', 'Cart addition'],
            ['checkout', 'Checkout started'],
            ['order', 'Order placed'],
            ['delivered', 'Order delivered'],
            ['paid', 'Payment or cash collected'],
            ['repeat', 'Repeat purchase'],
        ];

        $sessions = DB::table('analytics_sessions as s')->where('s.is_internal', false)
            ->where('s.started_at', '>=', $p->utcFrom())->where('s.started_at', '<', $p->utcTo())
            ->when($f->has('device'), fn ($q) => $q->whereIn('s.device', $f->get('device')))
            ->when($f->has('channel'), fn ($q) => $q->whereIn('s.source', $f->get('channel')))
            ->when($f->has('campaign'), fn ($q) => $q->whereIn('s.campaign', $f->get('campaign')))
            ->select('s.session_id', 's.started_at', 's.user_id');

        $reached = array_fill_keys(array_column($stages, 0), 0);

        $events = DB::table('analytics_events as e')->joinSub($sessions, 's', 's.session_id', '=', 'e.session_id')
            ->where('e.is_internal', false)
            ->whereRaw(Sql::raw(self::windowSql()), [$window])
            ->when($f->ids('product') !== [], fn ($q) => $q->whereIn('e.product_id', $f->ids('product')))
            ->when($f->has('category'), fn ($q) => $q->whereIn('e.category', $f->get('category')))
            ->select('e.session_id', 'e.name', 'e.occurred_at', 'e.meta')
            ->orderBy('e.session_id')->orderBy('e.occurred_at');

        $total = DB::table('analytics_sessions as s')->where('s.is_internal', false)->where('s.started_at', '>=', $p->utcFrom())->where('s.started_at', '<', $p->utcTo())
            ->when($f->has('device'), fn ($q) => $q->whereIn('s.device', $f->get('device')))
            ->when($f->has('channel'), fn ($q) => $q->whereIn('s.source', $f->get('channel')))
            ->when($f->has('campaign'), fn ($q) => $q->whereIn('s.campaign', $f->get('campaign')))
            ->count();

        // Which events can stand for which stage. A product page opened directly counts as discovery,
        // and "buy now" counts as the cart step: the two alternative paths into the funnel.
        $classes = [
            'discover' => ['product_impression', 'product_click', 'search', 'product_view'],
            'view' => ['product_view'],
            'interest' => ['wishlist_add', 'cart_add', 'buynow'],
            'cart' => ['cart_add', 'buynow'],
            'checkout' => ['checkout_started'],
            'order' => ['order_placed'],
            'delivered' => ['order_delivered'],
            'paid' => ['order_paid'],
        ];
        $chain = ['discover' => null, 'view' => 'discover', 'interest' => 'view', 'cart' => 'interest', 'checkout' => 'cart', 'order' => 'checkout', 'delivered' => 'order', 'paid' => 'order'];

        $flush = function (array $times) use (&$reached, $classes, $chain): void {
            $at = [];

            foreach ($chain as $stage => $after) {
                $floor = $after === null ? null : ($at[$after] ?? false);

                if ($floor === false) {
                    continue;
                }

                $found = null;

                foreach ($classes[$stage] as $name) {
                    foreach ($times[$name] ?? [] as $t) {
                        if (($floor === null || $t >= $floor) && ($found === null || $t < $found)) {
                            $found = $t;
                        }
                    }
                }

                if ($found !== null) {
                    $at[$stage] = $found;
                    $reached[$stage]++;
                }
            }
        };

        $current = null;
        $times = [];

        foreach ($events->cursor() as $e) {
            if ($current !== $e->session_id) {
                if ($current !== null) {
                    $flush($times);
                }

                $current = $e->session_id;
                $times = [];
            }

            $name = $e->name === 'checkout_started' && str_contains((string) $e->meta, 'buy_now') ? 'buynow' : $e->name;
            $times[$name][] = $e->occurred_at;

            if ($name === 'buynow') {
                $times['checkout_started'][] = $e->occurred_at;
            }
        }

        if ($current !== null) {
            $flush($times);
        }

        // Repeat purchase: the session's buyer had an earlier purchase occasion, or buys again within the window.
        $reached['repeat'] = self::repeatSessions($p, $f, $window);

        $out = [];
        $prev = null;
        $first = null;

        foreach ($stages as [$key, $label]) {
            $n = $key === 'visit' ? $total : $reached[$key];
            $first ??= $n;
            $out[] = [
                'key' => $key, 'label' => $label, 'sessions' => $n,
                'rate' => $first > 0 ? round($n / $first, 4) : null,
                'drop' => $prev !== null && $prev > 0 ? round(1 - ($n / $prev), 4) : null,
            ];
            $prev = $n;
        }

        return $out;
    }

    private static function windowSql(): string
    {
        return DB::connection()->getDriverName() === 'sqlite'
            ? "e.occurred_at <= datetime(s.started_at, '+' || ? || ' days')"
            : 'e.occurred_at <= DATE_ADD(s.started_at, INTERVAL ? DAY)';
    }

    /** Sessions whose buyer has made a purchase occasion before this one, or another within the window. */
    private static function repeatSessions(Period $p, Filters $f, int $window): int
    {
        $orders = DB::table('analytics_attributions as a')
            ->join('analytics_sessions as s', 's.session_id', '=', 'a.session_id')
            ->join('orders as o', 'o.id', '=', 'a.order_id')
            ->where('s.is_internal', false)
            ->where('s.started_at', '>=', $p->utcFrom())->where('s.started_at', '<', $p->utcTo())
            ->whereNotIn('o.status', self::NOT_COUNTED)
            ->select('a.session_id', 'o.buyer_id', 'o.created_at', Sql::raw('coalesce(o.payment_group_id, -o.id) as occasion'))
            ->get();

        $count = 0;

        foreach ($orders->groupBy('session_id') as $rows) {
            $buyer = $rows->first()->buyer_id;
            $occasions = $rows->pluck('occasion')->unique();
            $placed = $rows->min('created_at');

            $earlier = DB::table('orders')->where('buyer_id', $buyer)->where('created_at', '<', $placed)->whereNotIn('status', self::NOT_COUNTED)->exists();

            if ($earlier || $occasions->count() > 1) {
                $count++;
            }
        }

        return $count;
    }

    /** First and last event day of tracking, in Kampala days. */
    public static function trackingSince(): ?string
    {
        $first = DB::table('analytics_events')->min('occurred_at');

        return $first === null ? null : CarbonImmutable::parse($first, 'UTC')->setTimezone(Sql::TZ)->toDateString();
    }
}
