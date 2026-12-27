<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Currency;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<Currency> */
class CurrenciesSection extends Section
{
    public function viewers(): array
    {
        return ['finance'];
    }

    public function title(): string
    {
        return 'Currencies';
    }

    public function description(): string
    {
        return 'Supported currencies and admin-configured exchange rates.';
    }

    public function empty(): string
    {
        return 'No currencies configured yet.';
    }

    protected function query(Request $request): Builder
    {
        return Currency::query()->orderByDesc('is_default')->orderBy('code');
    }

    public function columns(): array
    {
        return [
            self::col('code', 'Code'),
            self::col('symbol', 'Symbol'),
            self::col('rate', 'Exchange Rate'),
            self::col('default', 'Default'),
            self::col('status', 'Status', 'status'),
        ];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'code' => $record->code,
            'symbol' => $record->symbol,
            'rate' => (string) $record->exchange_rate,
            'default' => $record->is_default ? 'Yes' : 'No',
            'status' => $record->is_active ? 'active' : 'inactive',
        ];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('code', 'like', "%{$term}%");
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Currencies', 'value' => Currency::query()->count(), 'kind' => 'count'],
            ['label' => 'Active', 'value' => Currency::query()->where('is_active', true)->count(), 'kind' => 'count'],
        ];
    }
}
