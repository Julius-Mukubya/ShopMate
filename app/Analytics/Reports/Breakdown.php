<?php

namespace App\Analytics\Reports;

use App\Analytics\Filters;
use App\Analytics\Identity;
use App\Analytics\OrderQuery;
use App\Analytics\Period;
use App\Analytics\Sql;

/**
 * Orders grouped by one dimension: the engine behind every "by product / category / business / area …"
 * table. Each order is counted once per group, so a total of the rows equals the order total.
 */
final class Breakdown
{
    public const DIMENSIONS = [
        'category' => 'Category', 'subcategory' => 'Subcategory', 'product' => 'Product', 'supplier' => 'Supplier (fulfilling)',
        'broker' => 'Broker (selling trader)', 'area' => 'Delivery area', 'channel' => 'Marketing channel', 'payment' => 'Payment method',
        'price' => 'Price range', 'status' => 'Order status', 'campaign' => 'Campaign',
    ];

    /**
     * @return list<array{key: string, label: string, orders: int, units: int, value: float, aov: float|null, share: float|null, previous: float|null, growth: float|null, fee: float, supplier_net: float, broker_earning: float}>
     */
    public static function run(string $dimension, Period $period, Filters $filters, ?string $basis = null): array
    {
        $current = self::group($dimension, $period, $filters, false, $basis);
        $previous = $period->hasCompare() ? self::group($dimension, $period, $filters, true, $basis) : [];
        $total = array_sum(array_column($current, 'value'));
        $names = (array) config('catalog.categories');

        $rows = [];

        foreach ($current as $key => $row) {
            $prev = $previous[$key]['value'] ?? null;
            $label = match ($dimension) {
                'category' => (string) ($names[$key]['name'] ?? ($key === '' ? 'Uncategorised' : $key)),
                'channel' => Identity::label($key === '' ? 'direct' : $key),
                'payment' => Filters::PAYMENT_METHODS[$key] ?? $key,
                'price' => Filters::PRICE_RANGES[$key][0] ?? $key,
                'status' => ucfirst(str_replace('_', ' ', $key)),
                'area' => $key === '' ? 'Not recorded' : mb_convert_case($key, MB_CASE_TITLE),
                default => $row['label'] !== '' ? $row['label'] : ($key === '' ? 'Not recorded' : $key),
            };

            $rows[] = [
                'key' => $key, 'label' => $label,
                'orders' => $row['orders'], 'units' => $row['units'], 'value' => $row['value'],
                'aov' => $row['orders'] > 0 ? round($row['value'] / $row['orders'], 2) : null,
                'share' => $total > 0 ? round($row['value'] / $total, 4) : null,
                'previous' => $prev,
                'growth' => $prev !== null && $prev > 0 ? round(($row['value'] - $prev) / $prev * 100, 1) : null,
                'fee' => $row['fee'], 'supplier_net' => $row['supplier_net'], 'broker_earning' => $row['broker_earning'],
            ];
        }

        usort($rows, fn (array $a, array $b): int => $b['value'] <=> $a['value']);

        return $rows;
    }

    /** @return array<string, array{label: string, orders: int, units: int, value: float, fee: float, supplier_net: float, broker_earning: float}> */
    private static function group(string $dimension, Period $period, Filters $filters, bool $comparison, ?string $basis): array
    {
        $q = OrderQuery::make($period, $filters, $comparison, $basis);

        if (in_array($dimension, ['channel', 'campaign'], true) && ! $filters->needsAttribution()) {
            $q->leftJoin('analytics_attributions as aa', 'aa.order_id', '=', 'orders.id');
        }

        [$key, $label] = match ($dimension) {
            'category' => [Sql::orderCategory(), "''"],
            'subcategory' => [Sql::orderSubcategory(), "''"],
            'product' => ['orders.product_id', 'max(orders.product_name)'],
            'supplier' => ['orders.seller_id', 'max(orders.shop_name)'],
            'broker' => ['orders.broker_id', 'max(orders.broker_name)'],
            'area' => ["lower(trim(coalesce(orders.shipping_city, '')))", "''"],
            'channel' => ['aa.last_source', "''"],
            'campaign' => ['aa.last_campaign', "''"],
            'payment' => ['orders.payment_method', "''"],
            'status' => ['orders.status', "''"],
            'price' => ["case when orders.unit_price < 10000 then 'under_10k' when orders.unit_price < 50000 then '10k_50k' when orders.unit_price < 100000 then '50k_100k' when orders.unit_price < 500000 then '100k_500k' else 'over_500k' end", "''"],
            default => ["'all'", "''"],
        };

        if ($dimension === 'broker') {
            $q->whereNotNull('orders.broker_id');
        }

        $rows = $q->addSelect(Sql::raw("coalesce(cast({$key} as char), '') as k, {$label} as l, count(*) as n, coalesce(sum(orders.quantity),0) as u, coalesce(sum(orders.gross_amount),0) as v, coalesce(sum(orders.platform_fee_amount),0) as f, coalesce(sum(orders.seller_net_amount),0) as s, coalesce(sum(orders.broker_earning_amount),0) as b"))
            ->groupBy(Sql::raw('k'))
            ->get();

        $out = [];

        foreach ($rows as $r) {
            $out[(string) $r->k] = ['label' => (string) $r->l, 'orders' => (int) $r->n, 'units' => (int) $r->u, 'value' => (float) $r->v, 'fee' => (float) $r->f, 'supplier_net' => (float) $r->s, 'broker_earning' => (float) $r->b];
        }

        return $out;
    }
}
