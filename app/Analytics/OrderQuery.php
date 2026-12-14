<?php

namespace App\Analytics;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/** Orders in a period with the chosen filters, joined to their product. Every sales-type figure starts here. */
final class OrderQuery
{
    public static function make(Period $period, Filters $filters, bool $comparison = false, ?string $basis = null): Builder
    {
        $from = $comparison ? $period->compareUtcFrom() : $period->utcFrom();
        $to = $comparison ? $period->compareUtcTo() : $period->utcTo();

        $query = DB::table('orders')
            ->join('products', 'products.id', '=', 'orders.product_id')
            ->where('orders.created_at', '>=', $from)
            ->where('orders.created_at', '<', $to);

        if ($filters->needsAttribution()) {
            $query->join('analytics_attributions as aa', 'aa.order_id', '=', 'orders.id');
        }

        $statuses = $filters->statuses($basis);

        if ($statuses !== null) {
            $query->whereIn('orders.status', $statuses);
        }

        return $filters->applyToOrders($query);
    }

    /**
     * One scalar row of the headline sales figures for a period.
     *
     * @return array<string, float|int>
     */
    public static function totals(Period $period, Filters $filters, bool $comparison = false): array
    {
        $base = fn (?string $basis) => self::make($period, $filters, $comparison, $basis);

        $placed = (clone $base('placed'))->selectRaw('count(*) as n, coalesce(sum(orders.quantity),0) as units, coalesce(sum(orders.gross_amount),0) as value, count(distinct orders.buyer_id) as buyers')->first();
        $confirmed = (clone $base('confirmed'))->selectRaw('count(*) as n, coalesce(sum(orders.quantity),0) as units, coalesce(sum(orders.gross_amount),0) as value, count(distinct orders.buyer_id) as buyers')->first();
        $delivered = (clone $base('delivered'))->selectRaw('count(*) as n, coalesce(sum(orders.quantity),0) as units, coalesce(sum(orders.gross_amount),0) as value')->first();
        $cancelled = (clone $base('placed'))->where('orders.status', 'cancelled')->count();

        return [
            'placed' => (int) $placed->n,
            'placed_value' => (float) $placed->value,
            'placed_units' => (int) $placed->units,
            'confirmed' => (int) $confirmed->n,
            'gmv' => (float) $confirmed->value,
            'units' => (int) $confirmed->units,
            'buyers' => (int) $confirmed->buyers,
            'delivered' => (int) $delivered->n,
            'delivered_value' => (float) $delivered->value,
            'delivered_units' => (int) $delivered->units,
            'cancelled' => $cancelled,
        ];
    }
}
