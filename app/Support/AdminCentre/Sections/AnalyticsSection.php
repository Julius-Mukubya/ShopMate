<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\DailyMetric;
use App\Models\User;
use App\Services\MetricsService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * Daily figures rebuilt from orders, users and products by
 * `shopmate:rebuild-metrics`. Nothing here is estimated.
 *
 * @extends Section<DailyMetric>
 */
class AnalyticsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'finance'];
    }

    public function title(): string
    {
        return 'Reports and Analytics';
    }

    public function description(): string
    {
        return 'Daily figures counted from the records. Rebuilt nightly, or now with the action below.';
    }

    public function empty(): string
    {
        return 'No daily figures yet. Rebuild them to count the records.';
    }

    protected function query(Request $request): Builder
    {
        return DailyMetric::query()->where('dimension', '')->latest('date')->orderBy('metric');
    }

    public function columns(): array
    {
        return [self::col('date', 'Day', 'date'), self::col('metric', 'Figure'), self::col('value', 'Value')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'date' => $record->date->toDateString(),
            'metric' => MetricsService::METRICS[$record->metric] ?? $record->metric,
            'value' => in_array($record->metric, ['paid_volume', 'platform_fees'], true) ? 'UGX '.number_format((float) $record->value) : number_format((float) $record->value),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'metric', 'label' => 'Figure', 'options' => self::options(MetricsService::METRICS)]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['metric'])) {
            $query->where('metric', $chosen['metric']);
        }
    }

    public function summary(User $viewer): array
    {
        $since = now()->subDays(29)->toDateString();
        $sum = fn (string $metric): float => (float) DailyMetric::query()->where('dimension', '')->where('metric', $metric)->where('date', '>=', $since)->sum('value');

        return [
            ['label' => 'Paid orders, 30 days', 'value' => (int) $sum('paid_orders'), 'kind' => 'count'],
            ['label' => 'Paid value, 30 days', 'value' => $sum('paid_volume'), 'kind' => 'money'],
            ['label' => 'Platform charges, 30 days', 'value' => $sum('platform_fees'), 'kind' => 'money'],
            ['label' => 'New accounts, 30 days', 'value' => (int) $sum('new_users'), 'kind' => 'count'],
        ];
    }

    public function series(): array
    {
        $series = app(MetricsService::class)->series(30);
        $out = [];

        foreach (['paid_volume' => 'money', 'paid_orders' => 'count', 'new_users' => 'count'] as $metric => $kind) {
            if (isset($series[$metric])) {
                $out[] = ['label' => MetricsService::METRICS[$metric], 'kind' => $kind, 'points' => $series[$metric]];
            }
        }

        return $out;
    }

    public function creator(User $viewer): ?array
    {
        return ['label' => 'Rebuild the last 30 days', 'fields' => []];
    }

    public function create(array $input, User $actor): string
    {
        $written = app(MetricsService::class)->rebuild(now()->subDays(29), now());

        return "Rebuilt {$written} figures.";
    }
}
