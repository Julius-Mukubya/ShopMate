<?php

namespace App\Analytics\Reports;

use App\Analytics\Filters;
use App\Analytics\OrderQuery;
use App\Analytics\Period;
use App\Analytics\Sql;
use Illuminate\Support\Facades\DB;

/** Shared, filter-aware queries over orders. */
final class OrderRows
{
    /** @return array<string, float> Kampala day => aggregate */
    public static function byDay(Period $period, Filters $filters, string $select, ?string $basis = null, bool $comparison = false): array
    {
        $rows = OrderQuery::make($period, $filters, $comparison, $basis)
            ->addSelect(Sql::raw(Sql::day('orders.created_at')->getValue(DB::connection()->getQueryGrammar()).' as d, '.$select.' as v'))
            ->groupBy('d')
            ->pluck('v', 'd');

        return $rows->map(fn ($v): float => (float) $v)->all();
    }
}
