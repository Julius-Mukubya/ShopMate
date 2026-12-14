<?php

namespace App\Analytics\Reports;

use App\Analytics\Filters;
use App\Analytics\OrderQuery;
use Illuminate\Support\Facades\DB;

class SalesReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'sales', 'label' => 'Sales Intelligence', 'description' => 'Orders, units and merchandise value, by every dimension.',
            'filters' => ['category', 'subcategory', 'product', 'supplier', 'broker', 'city', 'district', 'order_status', 'payment_status', 'payment_method', 'channel', 'device', 'price_range', 'customer_type', 'business_type'],
            'views' => ['overview' => 'Overview', 'trends' => 'Trends over time', 'orders' => 'Order outcomes', 'category' => 'By category', 'subcategory' => 'By subcategory', 'product' => 'By product', 'supplier' => 'By supplier', 'broker' => 'By broker', 'area' => 'By delivery area', 'channel' => 'By marketing channel', 'payment' => 'By payment method', 'price' => 'By price range'],
            'basis' => true, 'granularity' => true,
        ];
    }

    protected function build(): array
    {
        $p = $this->period;
        $f = $this->filters;
        $cmp = $p->hasCompare();
        $now = OrderQuery::totals($p, $f);
        $was = $cmp ? OrderQuery::totals($p, $f, true) : [];
        $prev = fn (string $k) => $cmp ? ($was[$k] ?? null) : null;
        $q = fn (?string $basis = 'placed') => OrderQuery::make($p, $f, false, $basis);

        $returnedOrders = (clone $q())->whereIn('orders.id', DB::table('return_requests')->select('order_id')->whereIn('status', ['approved', 'completed']))->count();
        $refunded = (clone $q())->whereIn('orders.id', DB::table('refunds')->select('order_id')->where('status', 'completed'))->count();
        $returnedUnits = (int) DB::table('return_requests')->whereIn('status', ['approved', 'completed'])->whereIn('order_id', (clone $q('delivered'))->select('orders.id'))->sum('quantity');
        $dispatched = (clone $q())->whereIn('orders.id', DB::table('deliveries')->select('order_id')->whereNotNull('dispatched_at'))->count();
        $groups = (clone $q('confirmed'))->whereNotNull('orders.payment_group_id')->distinct()->count('orders.payment_group_id');
        $singles = (clone $q('confirmed'))->whereNull('orders.payment_group_id')->count();
        $basisValue = (float) (clone $q($f->basis))->sum('orders.gross_amount');
        $basisValuePrev = $cmp ? (float) OrderQuery::make($p, $f, true, $f->basis)->sum('orders.gross_amount') : null;
        $basisOrders = (clone $q($f->basis))->count();
        $basisUnits = (int) (clone $q($f->basis))->sum('orders.quantity');

        // Repeat purchases: confirmed orders by buyers who had bought before the order.
        $repeat = (clone $q('confirmed'))->whereRaw("exists (select 1 from orders o2 where o2.buyer_id = orders.buyer_id and o2.created_at < orders.created_at and o2.status not in ('pending_payment','cancelled'))")->count();
        $buyers = max(1, $now['buyers']);

        $tiles = [
            $this->tile('Orders placed', $now['placed'], 'count', $prev('placed'), ['metric' => 'orders_placed', 'headline' => true]),
            $this->tile('Confirmed', $now['confirmed'], 'count', $prev('confirmed'), ['metric' => 'orders_confirmed', 'headline' => true]),
            $this->tile('Dispatched', $dispatched, 'count', null, ['hint' => 'Orders with a recorded dispatch.']),
            $this->tile('Delivered', $now['delivered'], 'count', $prev('delivered'), ['metric' => 'orders_delivered']),
            $this->tile('Cancelled', $now['cancelled'], 'count', $prev('cancelled'), ['tone' => 'warn-up']),
            $this->tile('Returned', $returnedOrders, 'count', null, ['hint' => 'Orders with an approved or completed return.']),
            $this->tile('Refunded', $refunded, 'count', null, ['hint' => 'Orders with a completed refund.']),
            $this->tile('Units ordered', $now['placed_units'], 'count', $prev('placed_units'), ['metric' => 'units']),
            $this->tile('Units delivered', $now['delivered_units'], 'count', $prev('delivered_units')),
            $this->tile('Net retained units', max(0, $now['delivered_units'] - $returnedUnits), 'count', null, ['hint' => 'Delivered units less units on approved returns.']),
            $this->tile('Sales value ('.mb_strtolower(Filters::BASES[$f->basis]).')', $basisValue, 'money', $basisValuePrev, ['metric' => 'gmv', 'headline' => true]),
            $this->tile('Average order value', $this->ratio($now['gmv'], $now['confirmed']), 'money', $cmp ? $this->ratio($was['gmv'] ?? 0, $was['confirmed'] ?? 0) : null, ['metric' => 'aov', 'headline' => true]),
            $this->tile('Average quantity', $this->ratio($now['units'], $now['confirmed']), 'decimal', $cmp ? $this->ratio($was['units'] ?? 0, $was['confirmed'] ?? 0) : null),
            $this->tile('Checkout groups', $groups + $singles, 'count', null, ['hint' => 'Carts paid together count once; each product line is still its own order.']),
            $this->tile('Orders per buyer', $this->ratio($now['confirmed'], $buyers), 'decimal', null, ['hint' => 'Purchase frequency in the period.']),
            $this->tile('Repeat-buyer orders', $repeat, 'count', null, ['hint' => 'Confirmed orders by customers who had bought before.']),
            $this->tile('Sales growth', $basisValuePrev !== null && $basisValuePrev > 0 ? round(($basisValue - $basisValuePrev) / $basisValuePrev, 4) : null, 'percent', null, ['note' => $cmp ? 'against the comparison period' : 'choose a comparison']),
        ];

        $valueSeries = $this->series($this->ordersByDay('sum(orders.gross_amount)', $f->basis), $cmp ? $this->ordersByDay('sum(orders.gross_amount)', $f->basis, true) : null);
        $orderSeries = $this->series($this->ordersByDay('count(*)', $f->basis), $cmp ? $this->ordersByDay('count(*)', $f->basis, true) : null);

        $view = $this->view();
        $own = ['overview', 'trends', 'orders'];
        // The overview, trends and outcomes pages are summaries: each one picks a breakdown that suits it. Every other view is a breakdown itself.
        $dimension = match ($view) {
            'overview' => 'category',
            'orders' => 'status',
            'trends' => null,
            default => $view,
        };
        $title = in_array($view, $own, true) ? ['category' => 'category', 'status' => 'order status'][$dimension ?? ''] ?? '' : mb_strtolower(self::meta()['views'][$view] ?? $view);
        $rows = $dimension !== null ? Breakdown::run($dimension, $p, $f, $dimension === 'status' ? null : $f->basis) : [];

        $valueBlock = $this->seriesBlock('Sales value ('.Filters::BASES[$f->basis].')', 'money', $valueSeries);
        $ordersBlock = $this->seriesBlock('Orders ('.Filters::BASES[$f->basis].')', 'count', $orderSeries);
        $blocks = [$valueBlock, $ordersBlock];

        if ($view === 'trends') {
            $points = [];

            foreach ($valueSeries as $i => $point) {
                $points[] = ['label' => $point['label'], 'value' => $point['value'], 'orders' => $orderSeries[$i]['value'] ?? 0, 'aov' => $this->ratio($point['value'], $orderSeries[$i]['value'] ?? 0)];
            }

            $blocks[] = $this->table('Sales by '.$f->granularity, [$this->col('label', 'Period'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Sales value', 'money'), $this->col('aov', 'Avg order', 'money')], array_reverse($points), 'Basis: '.Filters::BASES[$f->basis].'. Change the grouping above the chart to see weeks, months, quarters or years.', 400, 'label');
        } else {
            $blocks[] = $this->distribution('Sales by '.$title, [
                'value' => ['label' => 'Sales value', 'kind' => 'money', 'measure' => 'sales value', 'items' => array_values(array_filter(array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['value']], $rows), fn (array $i): bool => $i['value'] > 0))],
                'orders' => ['label' => 'Orders', 'kind' => 'count', 'measure' => 'orders', 'items' => array_values(array_filter(array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['orders']], $rows), fn (array $i): bool => $i['value'] > 0))],
                'units' => ['label' => 'Units', 'kind' => 'count', 'measure' => 'units sold', 'items' => array_values(array_filter(array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['units']], $rows), fn (array $i): bool => $i['value'] > 0))],
            ], 'Basis: '.($dimension === 'status' ? 'every order placed' : Filters::BASES[$f->basis]).'. Each order is in exactly one part, so the parts add up to the total.');
            $blocks[] = $this->table(
                'Sales by '.$title,
                [$this->col('label', Breakdown::DIMENSIONS[$dimension] ?? 'Group'), $this->col('orders', 'Orders', 'count'), $this->col('units', 'Units', 'count'), $this->col('value', 'Value', 'money'), $this->col('aov', 'Avg order', 'money'), $this->col('share', 'Share', 'percent'), $this->col('growth', 'Change', 'delta')],
                $rows,
                'Basis: '.($dimension === 'status' ? 'every order placed' : Filters::BASES[$f->basis]).'. Each order is in exactly one row, so the rows add up to the total. Category and subcategory are the ones recorded when the order was placed.',
            );
        }

        if ($f->basis === 'placed') {
            array_unshift($blocks, $this->note('"Orders placed" includes unpaid and cancelled orders. It measures demand at checkout, not completed sales. Switch the basis to Confirmed or Delivered for sales.', 'warn'));
        }

        return ['tiles' => $tiles, 'blocks' => $blocks];
    }
}
