<?php

namespace App\Analytics\Reports;

use App\Analytics\OrderQuery;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * How well the marketplace runs: speed, reliability and problems. Durations come only from timestamps that
 * were recorded; where a time was never recorded the order is left out of that average, not guessed.
 */
class OperationalReport extends Report
{
    public static function meta(): array
    {
        return [
            'id' => 'operations', 'label' => 'Operational Intelligence', 'description' => 'Speed of fulfilment, cancellations, returns, disputes, approvals and stock.',
            'filters' => ['category', 'supplier', 'broker', 'city', 'payment_method'],
            'views' => ['fulfilment' => 'Fulfilment speed', 'problems' => 'Cancellations, returns and complaints', 'approvals' => 'Approvals and moderation', 'stock' => 'Stock and requests'],
            'basis' => false, 'granularity' => false,
        ];
    }

    protected function build(): array
    {
        return match ($this->view()) {
            'problems' => $this->problems(),
            'approvals' => $this->approvals(),
            'stock' => $this->stock(),
            default => $this->fulfilment(),
        };
    }

    /**
     * @param  Collection<int, float>  $hours
     * @return array{avg: float|null, median: float|null, n: int}
     */
    private function stat(Collection $hours): array
    {
        if ($hours->isEmpty()) {
            return ['avg' => null, 'median' => null, 'n' => 0];
        }

        $sorted = $hours->sort()->values();
        $mid = intdiv($sorted->count(), 2);
        $median = $sorted->count() % 2 === 0 ? ($sorted[$mid - 1] + $sorted[$mid]) / 2 : $sorted[$mid];

        return ['avg' => round($hours->avg(), 1), 'median' => round($median, 1), 'n' => $hours->count()];
    }

    private function hours(?string $from, ?string $to): ?float
    {
        if ($from === null || $to === null) {
            return null;
        }

        $d = (strtotime($to) - strtotime($from)) / 3600;

        return $d < 0 ? null : $d;
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function fulfilment(): array
    {
        $p = $this->period;
        $rows = OrderQuery::make($p, $this->filters, false, 'placed')->leftJoin('deliveries as d', 'd.order_id', '=', 'orders.id')
            ->select('orders.id', 'orders.seller_id', 'orders.shop_name', 'orders.status', 'orders.created_at', 'orders.paid_at', 'orders.payment_method', 'd.dispatched_at', 'd.delivered_at')->limit(20000)->get();

        $toPay = $rows->filter(fn ($r) => $r->payment_method === 'online' && $r->paid_at)->map(fn ($r) => $this->hours($r->created_at, $r->paid_at))->filter(fn ($h) => $h !== null);
        $toDispatch = $rows->filter(fn ($r) => $r->dispatched_at)->map(fn ($r) => $this->hours($r->created_at, $r->dispatched_at))->filter(fn ($h) => $h !== null);
        $toDeliver = $rows->filter(fn ($r) => $r->dispatched_at && $r->delivered_at)->map(fn ($r) => $this->hours($r->dispatched_at, $r->delivered_at))->filter(fn ($h) => $h !== null);
        $total = $rows->filter(fn ($r) => $r->delivered_at)->map(fn ($r) => $this->hours($r->created_at, $r->delivered_at))->filter(fn ($h) => $h !== null);

        $confirmed = $rows->filter(fn ($r) => ! in_array($r->status, ['pending_payment', 'cancelled'], true));
        $delivered = $confirmed->where('status', 'delivered')->count();

        $by = $confirmed->groupBy('seller_id')->map(function (Collection $g): array {
            $disp = $g->filter(fn ($r) => $r->dispatched_at)->map(fn ($r) => $this->hours($r->created_at, $r->dispatched_at))->filter(fn ($h) => $h !== null);

            return ['label' => $g->first()->shop_name ?? '—', 'orders' => $g->count(), 'delivered' => $g->where('status', 'delivered')->count(), 'rate' => round($g->where('status', 'delivered')->count() / max(1, $g->count()), 4),
                'dispatch' => $disp->isEmpty() ? null : round($disp->avg(), 1), 'stuck' => $g->whereIn('status', ['processing', 'needs_attention'])->count()];
        })->sortByDesc('orders')->values();

        $stat = fn (Collection $c) => $this->stat($c);
        $d = $stat($toDispatch);
        $v = $stat($toDeliver);
        $pay = $stat($toPay);
        $all = $stat($total);

        return ['tiles' => [
            $this->tile('Hours to payment (online)', $pay['avg'], 'decimal', null, ['note' => $pay['n'].' orders', 'hint' => 'From placing to payment. Cash on delivery has no payment step.']),
            $this->tile('Hours to dispatch (average)', $d['avg'], 'decimal', null, ['note' => $d['n'].' orders']),
            $this->tile('Hours to dispatch (median)', $d['median'], 'decimal'),
            $this->tile('Hours dispatch to delivery', $v['avg'], 'decimal', null, ['note' => $v['n'].' orders']),
            $this->tile('Hours order to delivery', $all['avg'], 'decimal', null, ['note' => $all['n'].' orders']),
            $this->tile('Delivered of confirmed', $this->rate($delivered, $confirmed->count()), 'percent', null, ['hint' => 'Recent orders may still be on their way.']),
            $this->tile('Waiting to be dispatched', $confirmed->whereIn('status', ['processing'])->filter(fn ($r) => $r->dispatched_at === null)->count(), 'count', null, ['tone' => 'warn-up']),
        ], 'blocks' => [
            $this->note('Only orders with both timestamps recorded are included in each average, and orders from before delivery tracking began may lack them. The count beside each figure is how many orders it rests on.', 'info', 'Recorded durations only'),
            $this->table('Supplier fulfilment', [$this->col('label', 'Supplier'), $this->col('orders', 'Confirmed orders', 'count'), $this->col('delivered', 'Delivered', 'count'), $this->col('rate', 'Delivered share', 'percent'), $this->col('dispatch', 'Hours to dispatch', 'decimal'), $this->col('stuck', 'Still processing', 'count')], $by->all(), 'Responsiveness is measured as time to dispatch. A low delivered share on recent orders is expected.'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function problems(): array
    {
        $p = $this->period;
        $f = $this->filters;
        $cmp = $p->hasCompare();
        $now = OrderQuery::totals($p, $f);
        $was = $cmp ? OrderQuery::totals($p, $f, true) : [];
        $ids = OrderQuery::make($p, $f, false, 'placed')->select('orders.id');

        $cancel = DB::table('order_events as e')->join('orders', 'orders.id', '=', 'e.order_id')->where('e.to_status', 'cancelled')->whereIn('orders.id', (clone $ids))->get(['e.note', 'e.created_at as at', 'orders.created_at as placed']);
        $timing = ['Within an hour' => 0, '1–24 hours' => 0, '1–3 days' => 0, 'Over 3 days' => 0];

        foreach ($cancel as $c) {
            $h = $this->hours($c->placed, $c->at) ?? 0;
            $timing[match (true) {
                $h < 1 => 'Within an hour', $h < 24 => '1–24 hours', $h < 72 => '1–3 days', default => 'Over 3 days'
            }]++;
        }

        $reasons = $cancel->groupBy(fn ($c) => $this->reason($c->note))->map->count()->sortDesc()->take(12);
        $returns = DB::table('return_requests as r')->whereIn('r.order_id', (clone $ids))->get(['r.reason', 'r.status', 'r.created_at', 'r.decided_at']);
        $returnReasons = $returns->groupBy(fn ($r) => $this->reason($r->reason))->map->count()->sortDesc()->take(12);
        $refunds = DB::table('refunds')->whereIn('order_id', (clone $ids))->get(['status', 'created_at', 'decided_at', 'completed_at']);
        $decideHours = $refunds->filter(fn ($r) => $r->decided_at)->map(fn ($r) => $this->hours($r->created_at, $r->decided_at))->filter(fn ($h) => $h !== null);
        $payHours = $refunds->filter(fn ($r) => $r->completed_at && $r->decided_at)->map(fn ($r) => $this->hours($r->decided_at, $r->completed_at))->filter(fn ($h) => $h !== null);
        $disputes = DB::table('disputes')->whereIn('order_id', (clone $ids))->selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status');
        $disputeReasons = DB::table('disputes')->whereIn('order_id', (clone $ids))->get(['reason'])->groupBy(fn ($r) => $this->reason($r->reason))->map->count()->sortDesc()->take(10);
        $cases = DB::table('support_cases')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status');

        $bySupplier = OrderQuery::make($p, $f, false, 'placed')->selectRaw("orders.seller_id, max(orders.shop_name) as name, count(*) as placed, sum(case when orders.status = 'cancelled' then 1 else 0 end) as cancelled")->groupBy('orders.seller_id')->get()
            ->map(fn ($r): array => ['label' => $r->name ?? '—', 'placed' => (int) $r->placed, 'cancelled' => (int) $r->cancelled, 'rate' => $r->placed > 0 ? round($r->cancelled / $r->placed, 4) : null])
            ->filter(fn ($r) => $r['placed'] >= 3 && ($r['rate'] ?? 0) >= 0.3)->sortByDesc('rate')->values()->all();

        $cancelRate = $this->rate($now['cancelled'], $now['placed']);

        return ['tiles' => [
            $this->tile('Cancellation rate', $cancelRate, 'percent', $cmp ? $this->rate($was['cancelled'] ?? 0, $was['placed'] ?? 0) : null, ['metric' => 'cancellation_rate', 'tone' => 'warn-up']),
            $this->tile('Cancelled orders', $now['cancelled'], 'count', $was['cancelled'] ?? null),
            $this->tile('Return requests', $returns->count(), 'count'),
            $this->tile('Refund requests', $refunds->count(), 'count'),
            $this->tile('Hours to decide a refund', $this->stat($decideHours)['avg'], 'decimal'),
            $this->tile('Hours to pay a refund', $this->stat($payHours)['avg'], 'decimal'),
            $this->tile('Disputes', (int) $disputes->sum(), 'count', null, ['note' => (int) ($disputes['open'] ?? 0).' open']),
            $this->tile('Support cases', (int) $cases->sum(), 'count', null, ['hint' => 'Customer complaints and questions opened in the period.']),
        ], 'blocks' => [
            $this->bars('When orders are cancelled after being placed', 'count', array_map(fn ($k, $v): array => ['label' => $k, 'value' => $v], array_keys($timing), $timing), '', 'sequence'),
            $this->table('Cancellation reasons', [$this->col('label', 'Reason (as written)'), $this->col('n', 'Orders', 'count')], $reasons->map(fn ($n, $k): array => ['label' => $k, 'n' => $n])->values()->all(), 'Reasons are free text, so similar wording may be counted separately.'),
            $this->table('Return reasons', [$this->col('label', 'Reason (as written)'), $this->col('n', 'Returns', 'count')], $returnReasons->map(fn ($n, $k): array => ['label' => $k, 'n' => $n])->values()->all()),
            $this->table('Dispute reasons', [$this->col('label', 'Reason (as written)'), $this->col('n', 'Disputes', 'count')], $disputeReasons->map(fn ($n, $k): array => ['label' => $k, 'n' => $n])->values()->all()),
            $this->table('Suppliers with frequent cancellations', [$this->col('label', 'Supplier'), $this->col('placed', 'Orders', 'count'), $this->col('cancelled', 'Cancelled', 'count'), $this->col('rate', 'Cancellation rate', 'percent')], $bySupplier, 'At least three orders and 30% cancelled. A recurring problem to look into, not a verdict.'),
        ]];
    }

    private function reason(?string $text): string
    {
        $t = trim((string) $text);

        return $t === '' ? 'No reason recorded' : mb_substr(mb_strtolower($t), 0, 60);
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function approvals(): array
    {
        $p = $this->period;
        $apps = DB::table('supplier_applications')->where('status', '!=', 'draft')->where('submitted_at', '>=', $p->utcFrom())->where('submitted_at', '<', $p->utcTo())->get(['kind', 'status', 'submitted_at', 'decided_at']);
        $decided = $apps->filter(fn ($a) => $a->decided_at)->map(fn ($a) => $this->hours($a->submitted_at, $a->decided_at))->filter(fn ($h) => $h !== null);
        $byKind = $apps->groupBy('kind')->map(function (Collection $g, $kind): array {
            $dec = $g->filter(fn ($a) => $a->decided_at)->map(fn ($a) => $this->hours($a->submitted_at, $a->decided_at))->filter(fn ($h) => $h !== null);

            return ['label' => ucfirst((string) $kind), 'n' => $g->count(), 'approved' => $g->where('status', 'approved')->count(), 'rejected' => $g->where('status', 'rejected')->count(), 'waiting' => $g->where('status', 'submitted')->count(), 'hours' => $dec->isEmpty() ? null : round($dec->avg(), 1)];
        })->values();

        $moderated = DB::table('product_moderation_events as e')->where('e.created_at', '>=', $p->utcFrom())->where('e.created_at', '<', $p->utcTo())->selectRaw('e.to_status as k, count(*) as n')->groupBy('e.to_status')->pluck('n', 'k');
        $approved = (int) ($moderated['approved'] ?? 0);
        $rejected = (int) ($moderated['rejected'] ?? 0);
        $reviewHours = DB::table('products')->whereNotNull('reviewed_at')->where('reviewed_at', '>=', $p->utcFrom())->where('reviewed_at', '<', $p->utcTo())->limit(20000)->get(['created_at', 'reviewed_at'])->map(fn ($r) => $this->hours($r->created_at, $r->reviewed_at))->filter(fn ($h) => $h !== null);

        return ['tiles' => [
            $this->tile('Business applications', $apps->count(), 'count'),
            $this->tile('Waiting for a decision', $apps->where('status', 'submitted')->count(), 'count', null, ['tone' => 'warn-up']),
            $this->tile('Hours to decide an application', $this->stat($decided)['avg'], 'decimal', null, ['note' => $decided->count().' decided']),
            $this->tile('Products approved', $approved, 'count'),
            $this->tile('Products rejected', $rejected, 'count'),
            $this->tile('Product rejection rate', $this->rate($rejected, $approved + $rejected), 'percent', null, ['hint' => 'Rejected of products decided.']),
            $this->tile('Hours to review a product', $this->stat($reviewHours)['avg'], 'decimal', null, ['note' => $reviewHours->count().' reviewed']),
        ], 'blocks' => [
            $this->table('Applications by type', [$this->col('label', 'Type'), $this->col('n', 'Submitted', 'count'), $this->col('approved', 'Approved', 'count'), $this->col('rejected', 'Rejected', 'count'), $this->col('waiting', 'Waiting', 'count'), $this->col('hours', 'Hours to decide', 'decimal')], $byKind->all(), 'Hours run from submission to decision, over decided applications only.'),
        ]];
    }

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    private function stock(): array
    {
        $p = $this->period;
        $live = DB::table('products')->where('status', 'approved')->whereNull('archived_at')->where('visibility', 'public');
        $total = (clone $live)->count();
        $out = (clone $live)->where('stock_quantity', '<=', 0)->count();
        $low = (clone $live)->whereNotNull('stock_quantity')->where('stock_quantity', '>', 0)->whereColumn('stock_quantity', '<=', 'low_stock_threshold')->count();
        $moves = DB::table('inventory_movements')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->selectRaw('type, count(*) as n, sum(quantity) as q')->groupBy('type')->get();
        $stockouts = DB::table('inventory_movements')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->where('balance_after', '<=', 0)->where('quantity', '<', 0)->count();
        $respond = DB::table('request_offers as o')->join('sourcing_requests as r', 'r.id', '=', 'o.sourcing_request_id')->where('r.created_at', '>=', $p->utcFrom())->where('r.created_at', '<', $p->utcTo())
            ->selectRaw('r.id as rid, r.created_at as requested, min(o.created_at) as first')->groupBy('r.id', 'r.created_at')->limit(20000)->get()->map(fn ($r) => $this->hours($r->requested, $r->first))->filter(fn ($h) => $h !== null);
        $reqTotal = DB::table('sourcing_requests')->where('created_at', '>=', $p->utcFrom())->where('created_at', '<', $p->utcTo())->count();

        return ['tiles' => [
            $this->tile('Products on sale', $total, 'count'),
            $this->tile('Out of stock', $out, 'count', null, ['tone' => 'warn-up', 'hint' => 'Tracked products at zero. Products that do not track stock are never counted here.']),
            $this->tile('Low stock', $low, 'count', null, ['hint' => 'At or under the product\'s own low-stock level.']),
            $this->tile('Availability', $this->rate($total - $out, $total), 'percent'),
            $this->tile('Times stock hit zero', $stockouts, 'count', null, ['note' => 'in the period']),
            $this->tile('Hours to first offer on a request', $this->stat($respond)['avg'], 'decimal', null, ['note' => $respond->count().' of '.$reqTotal.' requests']),
        ], 'blocks' => [
            $this->table('Stock movements in the period', [$this->col('label', 'Type'), $this->col('n', 'Movements', 'count'), $this->col('q', 'Net units', 'count')], $moves->map(fn ($r): array => ['label' => ucfirst(str_replace('_', ' ', (string) $r->type)), 'n' => (int) $r->n, 'q' => (int) $r->q])->all(), 'Movements are the stock changes the system recorded: sales, adjustments and returns to stock.'),
            $this->note('How long a product stayed out of stock was not recorded, so unavailable time is not reported.', 'info'),
        ]];
    }
}
