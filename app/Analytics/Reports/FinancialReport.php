<?php

namespace App\Analytics\Reports;

use App\Analytics\Filters;
use App\Analytics\OrderQuery;
use App\Analytics\Period;
use Illuminate\Support\Facades\DB;

/**
 * Money, read from the records that already settle it: order snapshots, the ledger, settlements, refunds
 * and payouts. Nothing here is recalculated from today's prices, rates or terms.
 */
class FinancialReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'financial', 'label' => 'Financial Intelligence', 'description' => 'Merchandise value, cash, platform revenue, earnings and settlements. Read from the finance records; no rule is changed.',
            'filters' => ['category', 'supplier', 'broker', 'city', 'order_status', 'payment_status', 'payment_method', 'channel', 'campaign'],
            'views' => ['summary' => 'Summary', 'revenue' => 'Revenue and platform charges', 'earnings' => 'Earnings and settlements', 'category' => 'By category', 'supplier' => 'By supplier', 'broker' => 'By broker', 'payment' => 'By payment method', 'area' => 'By delivery area', 'status' => 'By order status', 'campaign' => 'By campaign', 'product' => 'By product'],
            'basis' => false, 'granularity' => true,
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
        $cash = Stats::cash($p, $f);
        $cashPrev = $cmp ? Stats::cash($p, $f, true) : null;
        $ledger = Stats::ledger($p);
        $ledgerPrev = $cmp ? Stats::ledger($p, true) : null;

        $q = fn (string $basis = 'placed') => OrderQuery::make($p, $f, false, $basis);
        $cancelledValue = (float) $q()->where('orders.status', 'cancelled')->sum('orders.gross_amount');
        $refunds = DB::table('refunds as r')->join('orders', 'orders.id', '=', 'r.order_id')->where('r.status', 'completed')->whereIn('orders.id', $q()->select('orders.id'));
        $refunded = (float) $refunds->sum('r.amount');
        $codOrders = (clone $q('confirmed'))->where('orders.payment_method', 'cod');
        $codCount = (clone $codOrders)->count();
        $codValue = (float) (clone $codOrders)->sum('orders.gross_amount');
        $fee = (float) $q('confirmed')->sum('orders.platform_fee_amount');
        $feePrev = $cmp ? (float) OrderQuery::make($p, $f, true, 'confirmed')->sum('orders.platform_fee_amount') : null;

        $settle = DB::table('settlements as s')->join('orders', 'orders.id', '=', 's.order_id')->whereIn('orders.id', $q()->select('orders.id'))->selectRaw('s.status as k, count(*) as n, sum(s.seller_net_amount + s.broker_earning_amount) as earnings, sum(s.gross_amount) as gross')->groupBy('s.status')->get();
        $payouts = DB::table('payouts')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->selectRaw('status as k, count(*) as n, sum(amount) as amount')->groupBy('status')->get();
        $refundActivity = DB::table('refunds')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->selectRaw('status as k, count(*) as n, sum(amount) as amount')->groupBy('status')->get();

        $held = (float) $settle->where('k', 'held')->sum('earnings');
        $released = (float) $settle->whereIn('k', ['released', 'paid'])->sum('earnings');

        $tiles = [
            $this->tile('Gross merchandise value', $now['gmv'], 'money', $prev('gmv'), ['metric' => 'gmv', 'headline' => true]),
            $this->tile('Ordered value', $now['placed_value'], 'money', $prev('placed_value'), ['metric' => 'ordered_value']),
            $this->tile('Delivered value', $now['delivered_value'], 'money', $prev('delivered_value'), ['metric' => 'delivered_value']),
            $this->tile('Cancelled value', $cancelledValue, 'money'),
            $this->tile('Refunded value', $refunded, 'money', null, ['hint' => 'Completed refunds on orders in the period.']),
            $this->tile('Net merchandise value', max(0, $now['delivered_value'] - $refunded), 'money', null, ['hint' => 'Delivered value less completed refunds. A refund on an order that is not yet delivered is not subtracted twice.']),
            $this->tile('Delivery charges', null, 'money', null, ['hint' => 'Orders do not record a delivery charge separately, so it cannot be reported.', 'note' => 'not recorded']),
            $this->tile('Average order value', $this->ratio($now['gmv'], $now['confirmed']), 'money', $cmp ? $this->ratio($was['gmv'] ?? 0, $was['confirmed'] ?? 0) : null, ['metric' => 'aov']),
            $this->tile('Cash-on-delivery orders', $codCount, 'count', null, ['note' => number_format($codValue).' UGX']),
            $this->tile('Cash collected (cash on delivery)', $cash['cod'], 'money', $cashPrev['cod'] ?? null, ['metric' => 'cash_collected', 'note' => 'held by the supplier, not Aire']),
            $this->tile('Online payments verified', $cash['online'], 'money', $cashPrev['online'] ?? null, ['metric' => 'cash_collected', 'headline' => true]),
            $this->tile('Platform charges recorded on orders', $fee, 'money', $feePrev, ['hint' => 'The platform charge snapshotted on confirmed orders. Not the same as revenue Aire has recognised.']),
            $this->tile('Recognised platform revenue', $ledger['platform'], 'money', $ledgerPrev['platform'] ?? null, ['metric' => 'platform_revenue', 'headline' => true]),
            $this->tile('Supplier earnings (ledger)', $ledger['supplier'], 'money', $ledgerPrev['supplier'] ?? null),
            $this->tile('Broker earnings (ledger)', $ledger['broker'], 'money', $ledgerPrev['broker'] ?? null),
            $this->tile('Earnings held in settlements', $held, 'money', null, ['hint' => 'Settlements still held: not available to suppliers or brokers.', 'headline' => true]),
            $this->tile('Earnings released', $released, 'money'),
        ];

        $view = $this->view();
        $blocks = [];

        if ($view === 'summary') {
            $blocks[] = $this->seriesBlock('Merchandise value (confirmed orders)', 'money', $this->series($this->ordersByDay('sum(orders.gross_amount)', 'confirmed'), $cmp ? $this->ordersByDay('sum(orders.gross_amount)', 'confirmed', true) : null));
            $blocks[] = $this->seriesBlock('Platform charges recorded on orders', 'money', $this->series($this->ordersByDay('sum(orders.platform_fee_amount)', 'confirmed')));
            $blocks[] = $this->distribution('Where merchandise value comes from', $this->splits($p, $f, $now['gmv'], [
                'category' => 'By category', 'payment' => 'By payment method', 'status' => 'By order status',
            ]), 'Confirmed orders. Each order is in exactly one part, so the parts add up to the merchandise value.');
            $blocks[] = $this->table('Settlements for these orders', [$this->col('label', 'Status'), $this->col('n', 'Settlements', 'count'), $this->col('gross', 'Order value', 'money'), $this->col('earnings', 'Supplier and broker earnings', 'money')],
                $settle->map(fn ($r): array => ['label' => ucfirst((string) $r->k), 'n' => (int) $r->n, 'gross' => (float) $r->gross, 'earnings' => (float) $r->earnings])->all(), 'Held settlements are not available earnings and are not counted as revenue. Cash-on-delivery commission policy is still pending, so it is excluded from recognised revenue.');
            $blocks[] = $this->table('Payout activity', [$this->col('label', 'Status'), $this->col('n', 'Payouts', 'count'), $this->col('amount', 'Amount', 'money')], $payouts->map(fn ($r): array => ['label' => ucfirst((string) $r->k), 'n' => (int) $r->n, 'amount' => (float) $r->amount])->all(), 'Payout requests created in the period. No payout is started or changed from here.');
            $blocks[] = $this->table('Refund activity', [$this->col('label', 'Status'), $this->col('n', 'Refunds', 'count'), $this->col('amount', 'Amount', 'money')], $refundActivity->map(fn ($r): array => ['label' => ucfirst((string) $r->k), 'n' => (int) $r->n, 'amount' => (float) $r->amount])->all());
            $blocks[] = $this->note('Historical amounts are the figures recorded on each order and ledger entry when it happened. They are never recalculated from current prices, commission rates or broker terms. Cash collected by a supplier is not money Aire holds. Disabled payment gateways, commission collection, settlements and payouts stay as they are.', 'info', 'How these figures are kept honest');
        } elseif ($view === 'revenue') {
            $byCategory = Breakdown::run('category', $p, $f, 'confirmed');
            $blocks[] = $this->note('Recognised platform revenue is read from the finance ledger. Platform charges recorded on orders are the amount each confirmed order was set to charge when it was placed; they are not revenue until the ledger recognises them, and cash-on-delivery commission is not yet recognised. The two are shown separately and never added together.', 'info', 'Revenue and platform charges are different things');
            $blocks[] = $this->seriesBlock('Platform charges recorded on orders', 'money', $this->series($this->ordersByDay('sum(orders.platform_fee_amount)', 'confirmed'), $cmp ? $this->ordersByDay('sum(orders.platform_fee_amount)', 'confirmed', true) : null), 'Confirmed orders by order date.');
            $blocks[] = $this->bars('Platform charges recorded, by category', 'money', array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['fee'], 'note' => $r['orders'].' orders'], array_slice($byCategory, 0, 12)));
            $blocks[] = $this->table('Platform charges by category', [$this->col('label', 'Category'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Merchandise value', 'money'), $this->col('fee', 'Platform charge recorded', 'money'), $this->col('share', 'Share of value', 'percent'), $this->col('growth', 'Value change', 'delta')], $byCategory, 'Each order is in one category, so the rows add up to the total.');
        } elseif ($view === 'earnings') {
            $suppliers = Breakdown::run('supplier', $p, $f, 'confirmed');
            $brokers = Breakdown::run('broker', $p, $f, 'confirmed');
            $blocks[] = $this->note('Earnings on orders are what each order recorded for the supplier and the broker. Whether they are held or released is read from settlements, and payouts are the requests made in the period. Nothing here starts, releases or changes a settlement or payout.', 'info', 'Earnings, settlements and payouts');
            $blocks[] = $this->table('Settlements for these orders', [$this->col('label', 'Status'), $this->col('n', 'Settlements', 'count'), $this->col('gross', 'Order value', 'money'), $this->col('earnings', 'Supplier and broker earnings', 'money')], $settle->map(fn ($r): array => ['label' => ucfirst((string) $r->k), 'n' => (int) $r->n, 'gross' => (float) $r->gross, 'earnings' => (float) $r->earnings])->all(), 'Held settlements are not available earnings.');
            $blocks[] = $this->table('Payout activity', [$this->col('label', 'Status'), $this->col('n', 'Payouts', 'count'), $this->col('amount', 'Amount', 'money')], $payouts->map(fn ($r): array => ['label' => ucfirst((string) $r->k), 'n' => (int) $r->n, 'amount' => (float) $r->amount])->all(), 'Payout requests created in the period.');
            $blocks[] = $this->bars('Supplier earnings recorded on orders (top 10)', 'money', array_map(fn (array $r): array => ['label' => $r['label'], 'value' => $r['supplier_net'], 'note' => $r['orders'].' orders'], array_slice($suppliers, 0, 10)));
            $blocks[] = $this->table('Supplier earnings', [$this->col('label', 'Supplier'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Merchandise value', 'money'), $this->col('supplier_net', 'Supplier receives', 'money'), $this->col('fee', 'Platform charge', 'money')], $suppliers, 'Order snapshots on confirmed orders.');
            $blocks[] = $this->table('Broker earnings', [$this->col('label', 'Broker'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Merchandise value', 'money'), $this->col('broker_earning', 'Broker earns', 'money')], $brokers, 'Orders sold through a broker only.');
        } else {
            $rows = Breakdown::run($view, $p, $f, 'confirmed');
            $blocks[] = $this->table('Financial breakdown '.mb_strtolower(self::meta()['views'][$view]), [
                $this->col('label', Breakdown::DIMENSIONS[$view] ?? 'Group'), $this->col('orders', 'Orders', 'count'), $this->col('value', 'Merchandise value', 'money'), $this->col('fee', 'Platform charge', 'money'), $this->col('supplier_net', 'Supplier receives', 'money'),
                $this->col('broker_earning', 'Broker earns', 'money'), $this->col('share', 'Share', 'percent'), $this->col('growth', 'Change', 'delta'),
            ], $rows, 'Amounts are the order snapshots on confirmed orders. Platform charge, supplier and broker amounts are what each order recorded; they are not revenue or settled cash.');
        }

        return ['tiles' => $tiles, 'blocks' => $blocks];
    }

    /**
     * Breakdowns of confirmed merchandise value for the distribution chart, plus how the order amounts were
     * allocated (platform charge, broker earning, supplier receives) as recorded on each order.
     *
     * @param  array<string, string>  $dimensions
     * @return array<string, array{label: string, kind: string, measure: string, items: list<array{label: string, value: float|int}>, note?: string}>
     */
    private function splits(Period $p, Filters $f, float $gmv, array $dimensions): array
    {
        $out = [];

        foreach ($dimensions as $dimension => $label) {
            $items = [];

            foreach (Breakdown::run($dimension, $p, $f, 'confirmed') as $row) {
                if ($row['value'] > 0) {
                    $items[] = ['label' => $row['label'], 'value' => $row['value']];
                }
            }

            $out[$dimension] = ['label' => $label, 'kind' => 'money', 'measure' => 'merchandise value', 'items' => $items];
        }

        $alloc = OrderQuery::make($p, $f, false, 'confirmed')->selectRaw('coalesce(sum(orders.platform_fee_amount),0) as fee, coalesce(sum(orders.broker_earning_amount),0) as broker, coalesce(sum(orders.seller_net_amount),0) as supplier')->first();
        $parts = ['Platform charge' => (float) ($alloc->fee ?? 0), 'Broker earnings' => (float) ($alloc->broker ?? 0), 'Supplier receives' => (float) ($alloc->supplier ?? 0)];

        // Only offered when the recorded parts really add up to the order amount.
        if ($gmv > 0 && abs(array_sum($parts) - $gmv) < 1) {
            $out['allocation'] = [
                'label' => 'By recorded allocation', 'kind' => 'money', 'measure' => 'merchandise value',
                'items' => array_values(array_filter(array_map(fn (string $k, float $v): array => ['label' => $k, 'value' => $v], array_keys($parts), $parts), fn (array $i): bool => $i['value'] > 0)),
                'note' => 'How each order amount was split when it was placed. These are recorded allocations, not revenue Aire has recognised or cash that has moved.',
            ];
        }

        return $out;
    }
}
