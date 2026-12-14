<?php

namespace App\Analytics;

use Carbon\CarbonImmutable;

/**
 * A reporting period and the period it is compared with, in Africa/Kampala.
 * `from` and `to` are whole Kampala days; `utcFrom`/`utcTo` bound them in stored UTC time.
 */
final class Period
{
    public const PERIODS = [
        'today' => 'Today', 'yesterday' => 'Yesterday', 'last7' => 'Last 7 days', 'last30' => 'Last 30 days',
        'this_week' => 'This week', 'last_week' => 'Previous week', 'this_month' => 'This month', 'last_month' => 'Previous month',
        'this_quarter' => 'This quarter', 'last_quarter' => 'Previous quarter', 'this_year' => 'This year', 'last_year' => 'Previous year',
        'all' => 'All available data', 'custom' => 'Custom range',
    ];

    public const COMPARES = [
        'previous' => 'Previous equivalent period', 'week' => 'Previous week', 'month' => 'Previous month', 'quarter' => 'Previous quarter',
        'year' => 'Previous year', 'same_last_year' => 'Same period last year', 'custom' => 'Custom comparison', 'none' => 'No comparison',
    ];

    public function __construct(
        public readonly CarbonImmutable $from,
        public readonly CarbonImmutable $to,
        public readonly ?CarbonImmutable $compareFrom,
        public readonly ?CarbonImmutable $compareTo,
        public readonly string $key,
        public readonly string $compareKey,
    ) {}

    public static function today(): CarbonImmutable
    {
        return CarbonImmutable::now(Sql::TZ)->startOfDay();
    }

    /** @param  array<string, mixed>  $input */
    public static function from(array $input, ?CarbonImmutable $earliest = null): self
    {
        $key = isset(self::PERIODS[$input['period'] ?? '']) ? (string) $input['period'] : 'last30';
        $today = self::today();

        [$from, $to] = match ($key) {
            'today' => [$today, $today],
            'yesterday' => [$today->subDay(), $today->subDay()],
            'last7' => [$today->subDays(6), $today],
            'this_week' => [$today->startOfWeek(), $today],
            'last_week' => [$today->subWeek()->startOfWeek(), $today->subWeek()->endOfWeek()->startOfDay()],
            'this_month' => [$today->startOfMonth(), $today],
            'last_month' => [$today->subMonthNoOverflow()->startOfMonth(), $today->subMonthNoOverflow()->endOfMonth()->startOfDay()],
            'this_quarter' => [$today->startOfQuarter(), $today],
            'last_quarter' => [$today->subQuarterNoOverflow()->startOfQuarter(), $today->subQuarterNoOverflow()->endOfQuarter()->startOfDay()],
            'this_year' => [$today->startOfYear(), $today],
            'last_year' => [$today->subYear()->startOfYear(), $today->subYear()->endOfYear()->startOfDay()],
            'all' => [($earliest ?? $today->subDays(29))->setTimezone(Sql::TZ)->startOfDay(), $today],
            'custom' => self::custom($input['from'] ?? null, $input['to'] ?? null, $today),
            default => [$today->subDays(29), $today],
        };

        if ($from->gt($to)) {
            [$from, $to] = [$to, $from];
        }

        $days = $from->diffInDays($to) + 1;
        $ck = isset(self::COMPARES[$input['compare'] ?? '']) ? (string) $input['compare'] : 'previous';
        $cf = $ct = null;

        switch ($ck) {
            case 'previous':
                $ct = $from->subDay();
                $cf = $ct->subDays($days - 1);
                break;
            case 'week':
                [$cf, $ct] = [$from->subWeek(), $to->subWeek()];
                break;
            case 'month':
                [$cf, $ct] = [$from->subMonthNoOverflow(), $to->subMonthNoOverflow()];
                break;
            case 'quarter':
                [$cf, $ct] = [$from->subQuarterNoOverflow(), $to->subQuarterNoOverflow()];
                break;
            case 'year':
            case 'same_last_year':
                [$cf, $ct] = [$from->subYear(), $to->subYear()];
                break;
            case 'custom':
                [$cf, $ct] = self::custom($input['compare_from'] ?? null, $input['compare_to'] ?? null, null);
                break;
        }

        if ($cf?->gt($ct)) {
            [$cf, $ct] = [$ct, $cf];
        }

        return new self($from, $to, $cf, $ct, $key, $ck);
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} */
    private static function custom(mixed $from, mixed $to, ?CarbonImmutable $fallback): array
    {
        $parse = function (mixed $value) use ($fallback): ?CarbonImmutable {
            if (! is_string($value) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
                return $fallback;
            }

            try {
                return CarbonImmutable::createFromFormat('Y-m-d', $value, Sql::TZ)->startOfDay();
            } catch (\Throwable) {
                return $fallback;
            }
        };
        $start = $parse($from) ?? self::today()->subDays(29);
        $end = $parse($to) ?? self::today();

        return [$start, $end];
    }

    public function days(): int
    {
        return (int) $this->from->diffInDays($this->to) + 1;
    }

    public function utcFrom(): CarbonImmutable
    {
        return $this->from->setTimezone('UTC');
    }

    public function utcTo(): CarbonImmutable
    {
        return $this->to->addDay()->setTimezone('UTC');
    }

    public function compareUtcFrom(): ?CarbonImmutable
    {
        return $this->compareFrom?->setTimezone('UTC');
    }

    public function compareUtcTo(): ?CarbonImmutable
    {
        return $this->compareTo?->addDay()->setTimezone('UTC');
    }

    public function hasCompare(): bool
    {
        return $this->compareFrom !== null && $this->compareTo !== null;
    }

    /** The period the comparison covers, as a period of its own (so one query function serves both). */
    public function asCompare(): self
    {
        return new self($this->compareFrom ?? $this->from, $this->compareTo ?? $this->to, null, null, 'custom', 'none');
    }

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return [
            'key' => $this->key,
            'label' => $this->key === 'custom' || $this->key === 'all' ? $this->from->toDateString().' to '.$this->to->toDateString() : self::PERIODS[$this->key],
            'from' => $this->from->toDateString(),
            'to' => $this->to->toDateString(),
            'days' => $this->days(),
            'compare' => $this->hasCompare() ? ['key' => $this->compareKey, 'label' => self::COMPARES[$this->compareKey], 'from' => $this->compareFrom?->toDateString(), 'to' => $this->compareTo?->toDateString()] : null,
            'timezone' => Sql::TZ,
        ];
    }
}
