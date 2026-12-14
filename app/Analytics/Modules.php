<?php

namespace App\Analytics;

use App\Analytics\Reports\BusinessReport;
use App\Analytics\Reports\CategoryReport;
use App\Analytics\Reports\CustomerReport;
use App\Analytics\Reports\DemandReport;
use App\Analytics\Reports\ExecutiveReport;
use App\Analytics\Reports\FinancialReport;
use App\Analytics\Reports\GeographyReport;
use App\Analytics\Reports\HealthReport;
use App\Analytics\Reports\InsightsReport;
use App\Analytics\Reports\MarketingReport;
use App\Analytics\Reports\OperationalReport;
use App\Analytics\Reports\ProductReport;
use App\Analytics\Reports\Report;
use App\Analytics\Reports\ReportsModule;
use App\Analytics\Reports\SalesReport;
use App\Analytics\Reports\TimeReport;
use App\Analytics\Reports\UsageReport;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The sections of Aire BI, in the order they are shown. */
final class Modules
{
    /** @var array<string, class-string<Report>> */
    public const ALL = [
        'executive' => ExecutiveReport::class,
        'sales' => SalesReport::class,
        'products' => ProductReport::class,
        'categories' => CategoryReport::class,
        'businesses' => BusinessReport::class,
        'customers' => CustomerReport::class,
        'demand' => DemandReport::class,
        'marketing' => MarketingReport::class,
        'geography' => GeographyReport::class,
        'time' => TimeReport::class,
        'usage' => UsageReport::class,
        'financial' => FinancialReport::class,
        'operations' => OperationalReport::class,
        'insights' => InsightsReport::class,
        'reports' => ReportsModule::class,
        'health' => HealthReport::class,
    ];

    /** @return list<array<string, mixed>> */
    public static function list(): array
    {
        $out = [];

        foreach (self::ALL as $id => $class) {
            $out[] = $class::meta();
        }

        return $out;
    }

    public static function make(string $id, Request $request): ?Report
    {
        $class = self::ALL[$id] ?? null;

        if ($class === null) {
            return null;
        }

        // "All available data" starts at the earliest thing held: an order, a raw event, or a day that survives only as a summary.
        $first = collect([DB::table('orders')->min('created_at'), DB::table('analytics_events')->min('occurred_at'), DB::table('analytics_daily')->min('day')])
            ->filter()->map(fn ($d) => CarbonImmutable::parse((string) $d, 'UTC'))->sort()->first();

        return new $class(
            Period::from($request->query(), $first),
            Filters::fromRequest($request),
        );
    }
}
