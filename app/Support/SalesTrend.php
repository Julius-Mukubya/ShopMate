<?php

namespace App\Support;

use App\Enums\PaymentStatus;
use App\Models\Order;
use Illuminate\Database\Eloquent\Builder;

/**
 * Paid amounts per day for the last two weeks, oldest first, for the small
 * bar charts on the dashboards. Days without sales are 0.
 */
class SalesTrend
{
    /**
     * @param  Builder<Order>  $orders  already limited to the right shop, if any
     * @param  'gross_amount'|'seller_net_amount'|'broker_earning_amount'  $column
     * @return list<array{date: string, amount: float}>
     */
    public static function lastTwoWeeks(Builder $orders, string $column = 'gross_amount'): array
    {
        $since = now()->subDays(13)->startOfDay();

        $byDay = $orders
            ->where('payment_status', PaymentStatus::Successful)
            ->where(fn (Builder $query) => $query->where('paid_at', '>=', $since)
                ->orWhere(fn (Builder $query) => $query->whereNull('paid_at')->where('created_at', '>=', $since)))
            ->get(['paid_at', 'created_at', $column])
            ->groupBy(fn (Order $order): string => ($order->paid_at ?? $order->created_at)?->toDateString() ?? '')
            ->map(fn ($day): float => (float) $day->sum($column));

        return array_map(
            function (int $daysAgo) use ($byDay): array {
                $date = now()->subDays($daysAgo)->toDateString();

                return ['date' => $date, 'amount' => (float) ($byDay[$date] ?? 0)];
            },
            range(13, 0),
        );
    }
}
