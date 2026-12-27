<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\TaxRate;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<TaxRate> */
class TaxRatesSection extends Section
{
    public function viewers(): array
    {
        return ['finance'];
    }

    public function title(): string
    {
        return 'Tax Rates';
    }

    public function description(): string
    {
        return 'Admin-configured tax/VAT rules by category or region.';
    }

    public function empty(): string
    {
        return 'No tax rates configured yet.';
    }

    protected function query(Request $request): Builder
    {
        return TaxRate::query()->latest('id');
    }

    public function columns(): array
    {
        return [
            self::col('name', 'Name'),
            self::col('category', 'Category'),
            self::col('region', 'Region'),
            self::col('rate', 'Rate (%)'),
            self::col('status', 'Status', 'status'),
        ];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'name' => $record->name,
            'category' => $record->category ?? 'All',
            'region' => $record->region ?? 'All',
            'rate' => (string) $record->rate_percent,
            'status' => $record->is_active ? 'active' : 'inactive',
        ];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('name', 'like', "%{$term}%");
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Total rules', 'value' => TaxRate::query()->count(), 'kind' => 'count'],
            ['label' => 'Active', 'value' => TaxRate::query()->where('is_active', true)->count(), 'kind' => 'count'],
        ];
    }
}
