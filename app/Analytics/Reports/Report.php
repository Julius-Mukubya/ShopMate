<?php

namespace App\Analytics\Reports;

use App\Analytics\Catalogue;
use App\Analytics\Filters;
use App\Analytics\History;
use App\Analytics\Period;
use App\Analytics\Settings;
use App\Analytics\Sql;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * One Aire BI module. It returns plain data (tiles, charts, tables) that the screen draws
 * and the exporter writes, so a number is worked out in exactly one place.
 */
abstract class Report
{
    public function __construct(protected readonly Period $period, protected readonly Filters $filters) {}

    /** @return array{id: string, label: string, description: string, filters: list<string>, views: array<string, string>, basis: bool, granularity: bool} */
    abstract public static function meta(): array;

    /** @return array{tiles: array<int, array<string, mixed>>, blocks: array<int, array<string, mixed>>} */
    abstract protected function build(): array;

    /**
     * Rows for export: the main table of the chosen view.
     *
     * @return array{headers: array<int, string>, rows: array<int, array<int|string, mixed>>}|null
     */
    public function export(): ?array
    {
        $data = $this->build();

        foreach ($data['blocks'] as $block) {
            if (($block['type'] ?? '') === 'table' && ! empty($block['rows'])) {
                $columns = $block['columns'];

                return [
                    'headers' => array_map(fn (array $c): string => $c['label'], $columns),
                    'rows' => array_map(fn (array $row): array => array_map(fn (array $c) => is_array($row[$c['key']] ?? null) ? ($row[$c['key']]['label'] ?? '') : ($row[$c['key']] ?? null), $columns), $block['rows']),
                ];
            }
        }

        return null;
    }

    /** @return array<string, mixed> */
    public function run(): array
    {
        $meta = static::meta();
        $built = $this->build();
        $history = History::blocks($meta['id'], $this->view(), $this->period, $this->filters);
        $built['blocks'] = array_merge($built['blocks'], $history['blocks']);

        return [
            'id' => $meta['id'],
            'title' => $meta['label'],
            'description' => $meta['description'],
            'period' => $this->period->toArray(),
            'view' => $this->view(),
            'tiles' => $built['tiles'],
            'blocks' => $built['blocks'],
            'coverage' => $this->coverage() + ['detailed_from' => $history['detailed_from']],
            'generated_at' => now()->toIso8601String(),
        ];
    }

    protected function view(): string
    {
        $views = static::meta()['views'];

        return isset($views[$this->filters->view]) ? $this->filters->view : (array_key_first($views) ?? '');
    }

    /* ------------------------------------------------------------------ coverage */

    /** @return array<string, mixed> */
    protected function coverage(): array
    {
        $firstEvent = DB::table('analytics_events')->min('occurred_at');
        $firstOrder = DB::table('orders')->min('created_at');
        $last = DB::table('analytics_events')->max('occurred_at');

        return [
            'tracking' => Settings::enabled(),
            'behaviour_since' => $firstEvent === null ? null : CarbonImmutable::parse($firstEvent, 'UTC')->setTimezone(Sql::TZ)->toDateString(),
            'orders_since' => $firstOrder === null ? null : CarbonImmutable::parse($firstOrder, 'UTC')->setTimezone(Sql::TZ)->toDateString(),
            'last_event' => $last === null ? null : CarbonImmutable::parse($last, 'UTC')->toIso8601String(),
        ];
    }

    /** True when behavioural tracking has recorded anything before the end of the period. */
    protected function hasBehaviour(): bool
    {
        $first = DB::table('analytics_events')->where('is_internal', false)->min('occurred_at');

        return $first !== null && CarbonImmutable::parse($first, 'UTC')->lt($this->period->utcTo());
    }

    /* ------------------------------------------------------------------ building blocks */

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    protected function tile(string $label, float|int|string|null $value, string $kind = 'count', float|int|null $previous = null, array $extra = []): array
    {
        $delta = null;

        if (is_numeric($value) && $previous !== null && $this->period->hasCompare()) {
            if ($kind === 'percent') {
                $delta = round(($value - $previous) * 100, 1);          // percentage points
            } elseif ($previous != 0) {
                $delta = round((($value - $previous) / abs($previous)) * 100, 1);
            }
        }

        return array_merge([
            'label' => $label, 'value' => $value, 'kind' => $kind,
            'delta' => $delta, 'deltaKind' => $kind === 'percent' ? 'points' : 'percent',
            'previous' => $this->period->hasCompare() ? $previous : null,
        ], $extra);
    }

    protected function rate(float|int $part, float|int $whole): ?float
    {
        return $whole > 0 ? round($part / $whole, 4) : null;
    }

    protected function ratio(float|int $part, float|int $whole): ?float
    {
        return $whole > 0 ? $part / $whole : null;
    }

    /**
     * Daily values (Y-m-d => number) bucketed to the chosen granularity, zero-filled.
     * Only for additive figures (counts, money): never for rates or unique counts.
     *
     * @param  array<string, float|int>  $byDay
     * @param  array<string, float|int>|null  $compareByDay
     * @return list<array{label: string, value: float|int, compare?: float|int|null}>
     */
    protected function series(array $byDay, ?array $compareByDay = null): array
    {
        $bucket = fn (CarbonImmutable $day): array => $this->bucket($day);
        $out = [];

        for ($day = $this->period->from; $day->lte($this->period->to); $day = $day->addDay()) {
            [$key, $label] = $bucket($day);
            $out[$key] ??= ['label' => $label, 'value' => 0];
            $out[$key]['value'] += $byDay[$day->toDateString()] ?? 0;
        }

        $points = array_values($out);

        if ($compareByDay !== null && $this->period->hasCompare()) {
            $cmp = [];

            for ($day = $this->period->compareFrom; $day->lte($this->period->compareTo); $day = $day->addDay()) {
                [$key] = $bucket($day);
                $cmp[] = [$key, $compareByDay[$day->toDateString()] ?? 0];
            }

            // Compare buckets are lined up by position, not by date.
            $sums = [];

            foreach ($cmp as [$key, $v]) {
                $sums[$key] = ($sums[$key] ?? 0) + $v;
            }

            $values = array_values($sums);

            foreach ($points as $i => $p) {
                $points[$i]['compare'] = $values[$i] ?? null;
            }
        }

        return $points;
    }

    /** @return array{0: string, 1: string} */
    protected function bucket(CarbonImmutable $day): array
    {
        return match ($this->filters->granularity) {
            'week' => [$day->startOfWeek()->toDateString(), 'Week of '.$day->startOfWeek()->format('j M')],
            'month' => [$day->format('Y-m'), $day->format('M Y')],
            'quarter' => [$day->format('Y').'Q'.$day->quarter, 'Q'.$day->quarter.' '.$day->format('Y')],
            'year' => [$day->format('Y'), $day->format('Y')],
            default => [$day->toDateString(), $day->format('j M')],
        };
    }

    /**
     * @param  array<array<string, mixed>>  $points
     * @return array<string, mixed>
     */
    protected function seriesBlock(string $title, string $kind, array $points, string $note = ''): array
    {
        return ['type' => 'series', 'title' => $title, 'kind' => $kind, 'points' => $points, 'note' => $note, 'hasCompare' => $this->period->hasCompare(), 'compareLabel' => $this->period->hasCompare() ? Period::COMPARES[$this->period->compareKey] : null];
    }

    /**
     * @param  list<array<string, mixed>>  $columns  each {key, label, kind?, align?}
     * @param  array<array<string, mixed>>  $rows
     * @return array<string, mixed>
     */
    protected function table(string $title, array $columns, array $rows, string $note = '', int $limit = 200, ?string $sort = null): array
    {
        $truncated = count($rows) > $limit;

        return ['type' => 'table', 'title' => $title, 'columns' => $columns, 'rows' => array_slice($rows, 0, $limit), 'total' => count($rows), 'truncated' => $truncated, 'note' => $note, 'sort' => $sort ?? ($columns[1]['key'] ?? null)];
    }

    /**
     * @param  array<array<string, mixed>>  $items  each {label, value, note?}
     * @return array<string, mixed>
     */
    protected function bars(string $title, string $kind, array $items, string $note = '', string $shape = 'ranking'): array
    {
        // "sequence" items follow a natural order (hours, weekdays, bands) and are drawn in that order;
        // "ranking" items are a list of entities, largest first.
        return ['type' => 'bars', 'title' => $title, 'kind' => $kind, 'items' => $items, 'note' => $note, 'shape' => $shape];
    }

    /**
     * Parts of one whole, in more than one way of splitting it. Each breakdown's items add up to the same total
     * (for example merchandise value by category, by payment method, or by how the order amount was allocated).
     *
     * @param  array<string, array{label: string, kind: string, measure?: string, items: list<array{label: string, value: float|int}>, note?: string}>  $breakdowns
     * @return array<string, mixed>
     */
    protected function distribution(string $title, array $breakdowns, string $note = ''): array
    {
        return ['type' => 'distribution', 'title' => $title, 'breakdowns' => $breakdowns, 'note' => $note];
    }

    /** @return array<string, mixed> */
    protected function note(string $text, string $tone = 'info', ?string $title = null): array
    {
        return ['type' => 'note', 'tone' => $tone, 'title' => $title, 'text' => $text];
    }

    /** @return array<string, mixed> */
    protected function unavailable(string $title, string $reason): array
    {
        return ['type' => 'unavailable', 'title' => $title, 'text' => $reason];
    }

    /** @return array<string, mixed> */
    protected function col(string $key, string $label, string $kind = 'text'): array
    {
        return ['key' => $key, 'label' => $label, 'kind' => $kind];
    }

    /**
     * Gives a row of figures its declared shape, so lists of rows keep one type everywhere.
     *
     * @param  array<string, mixed>  $row
     * @return array<string, mixed>
     */
    protected function shape(array $row): array
    {
        return $row;
    }

    protected function categoryName(?string $slug): string
    {
        if ($slug === null || $slug === '') {
            return 'Uncategorised';
        }

        return (string) (config("catalog.categories.{$slug}.name") ?? $slug);
    }

    /** @return array<string, string> slug => name */
    protected function categoryNames(): array
    {
        return array_map(fn (array $c): string => (string) $c['name'], (array) config('catalog.categories'));
    }

    /**
     * Orders per Kampala day for the main period, optionally the comparison, with a custom aggregate.
     *
     * @return array<string, float>
     */
    protected function ordersByDay(string $select, ?string $basis = null, bool $comparison = false): array
    {
        return OrderRows::byDay($this->period, $this->filters, $select, $basis, $comparison);
    }

    /** @return array<string, string> */
    protected function link(string $module, string $view = ''): array
    {
        return ['module' => $module, 'view' => $view];
    }

    /** The metric definition key this figure explains. */
    /** @return array<string, string>|null */
    protected function metric(string $key): ?array
    {
        return Catalogue::METRICS[$key] ?? null;
    }
}
