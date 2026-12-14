<?php

namespace App\Analytics\Reports;

use App\Analytics\Modules;
use Illuminate\Support\Facades\DB;

/** Ready-made reports and the exports that have been generated. A template is a saved choice of section, view and filters. */
class ReportsModule extends Report
{
    /** @var array<string, array{label: string, module: string, view: string, about: string}> */
    public const TEMPLATES = [
        'executive' => ['label' => 'Executive summary', 'module' => 'executive', 'view' => '', 'about' => 'Headline figures for the period.'],
        'sales' => ['label' => 'Sales report', 'module' => 'sales', 'view' => 'category', 'about' => 'Orders and value by category.'],
        'products' => ['label' => 'Product performance', 'module' => 'products', 'view' => '', 'about' => 'Product rankings for the period.'],
        'categories' => ['label' => 'Category report', 'module' => 'categories', 'view' => 'categories', 'about' => 'Demand, supply and sales by category.'],
        'suppliers' => ['label' => 'Supplier performance', 'module' => 'businesses', 'view' => '', 'about' => 'Suppliers and brokers.'],
        'customers' => ['label' => 'Customer report', 'module' => 'customers', 'view' => 'segments', 'about' => 'Customer groups, in aggregate.'],
        'demand' => ['label' => 'Market demand report', 'module' => 'demand', 'view' => '', 'about' => 'Requests, searches and unmet demand.'],
        'marketing' => ['label' => 'Marketing and traffic report', 'module' => 'marketing', 'view' => '', 'about' => 'Sources, campaigns and traders.'],
        'geography' => ['label' => 'Geographic report', 'module' => 'geography', 'view' => '', 'about' => 'Delivery areas and unmet demand.'],
        'seasonal' => ['label' => 'Seasonal report', 'module' => 'time', 'view' => '', 'about' => 'Patterns by hour, day and season.'],
        'finance' => ['label' => 'Financial report', 'module' => 'financial', 'view' => '', 'about' => 'Value, cash, earnings and settlements.'],
        'operations' => ['label' => 'Operational report', 'module' => 'operations', 'view' => '', 'about' => 'Fulfilment, problems and approvals.'],
        'insights' => ['label' => 'Insights summary', 'module' => 'insights', 'view' => 'new', 'about' => 'Insights waiting for review.'],
    ];

    public static function meta(): array
    {
        return ['id' => 'reports', 'label' => 'Reports and Exports', 'description' => 'Choose a report, preview it for a period, then download it as CSV, Excel or a printable page.', 'filters' => [], 'views' => ['templates' => 'Reports', 'files' => 'Generated files'], 'basis' => false, 'granularity' => false];
    }

    protected function build(): array
    {
        if ($this->view() === 'files') {
            $rows = DB::table('analytics_exports')->orderByDesc('id')->limit(50)->get()->map(fn ($e): array => [
                'id' => (int) $e->id, 'report' => self::TEMPLATES[$e->report]['label'] ?? $e->report, 'format' => strtoupper($e->format), 'status' => $e->status, 'rows' => (int) $e->rows,
                'created' => (string) $e->created_at, 'expires' => $e->expires_at, 'ready' => $e->status === 'ready',
            ])->all();

            return ['tiles' => [], 'blocks' => [['type' => 'exports', 'title' => 'Generated files', 'rows' => $rows, 'note' => 'Files are kept for the number of days set in Settings, then deleted.']]];
        }

        $modules = collect(Modules::list())->keyBy('id');

        return ['tiles' => [], 'blocks' => [
            ['type' => 'templates', 'title' => 'Reports', 'items' => array_map(fn (string $key, array $t): array => ['key' => $key] + $t + ['moduleLabel' => $modules[$t['module']]['label'] ?? $t['module']], array_keys(self::TEMPLATES), self::TEMPLATES),
                'note' => 'A report uses the period, comparison and filters you have chosen at the top. Exports contain figures, not customer contact details or message contents.'],
        ]];
    }
}
