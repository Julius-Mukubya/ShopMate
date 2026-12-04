<?php

namespace App\Services;

use App\Enums\PaymentStatus;
use App\Models\DailyMetric;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/**
 * Daily figures for the analytics pages, rebuilt from the source tables.
 * They are derived data: any day can be rebuilt at any time.
 */
class MetricsService
{
    public const METRICS = [
        'orders' => 'Orders placed',
        'paid_orders' => 'Paid orders',
        'paid_volume' => 'Paid order value',
        'platform_fees' => 'Platform charges on paid orders',
        'new_users' => 'New accounts',
        'new_products' => 'New products',
    ];

    public function rebuild(CarbonInterface $from, CarbonInterface $to): int
    {
        $written = 0;

        for ($day = CarbonImmutable::parse($from)->startOfDay(); $day->lte($to); $day = $day->addDay()) {
            $start = $day;
            $end = $day->endOfDay();
            $orders = fn () => DB::table('orders')->whereBetween('created_at', [$start, $end]);
            $paid = fn () => DB::table('orders')->where('payment_status', PaymentStatus::Successful->value)->whereBetween('paid_at', [$start, $end]);

            $values = [
                'orders' => $orders()->count(),
                'paid_orders' => $paid()->count(),
                'paid_volume' => (float) $paid()->sum('gross_amount'),
                'platform_fees' => (float) $paid()->sum('platform_fee_amount'),
                'new_users' => DB::table('users')->whereBetween('created_at', [$start, $end])->count(),
                'new_products' => DB::table('products')->whereBetween('created_at', [$start, $end])->count(),
            ];

            foreach ($values as $metric => $value) {
                DailyMetric::query()->updateOrCreate(
                    ['date' => $day->toDateString(), 'metric' => $metric, 'dimension' => ''],
                    ['value' => number_format((float) $value, 2, '.', '')],
                );
                $written++;
            }
        }

        return $written;
    }

    /**
     * @return array<string, list<array{date: string, value: float}>>
     */
    public function series(int $days = 30): array
    {
        $since = now()->subDays($days - 1)->toDateString();
        $rows = DailyMetric::query()->where('date', '>=', $since)->where('dimension', '')->orderBy('date')->get();
        $series = [];

        foreach ($rows as $row) {
            $series[$row->metric][] = ['date' => $row->date->toDateString(), 'value' => (float) $row->value];
        }

        return $series;
    }
}
