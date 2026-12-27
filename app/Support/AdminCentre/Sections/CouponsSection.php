<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Coupon;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<Coupon> */
class CouponsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'finance'];
    }

    public function title(): string
    {
        return 'Coupons & Promo Codes';
    }

    public function description(): string
    {
        return 'Checkout discount codes (percentage or fixed amount).';
    }

    public function empty(): string
    {
        return 'No coupons created yet.';
    }

    protected function query(Request $request): Builder
    {
        return Coupon::query()->latest('id');
    }

    public function columns(): array
    {
        return [
            self::col('code', 'Code'),
            self::col('type', 'Type'),
            self::col('value', 'Value', 'count'),
            self::col('uses', 'Uses', 'count'),
            self::col('expires', 'Expires', 'date'),
            self::col('status', 'Status', 'status'),
        ];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'code' => $record->code,
            'type' => $record->type,
            'value' => $record->value,
            'uses' => $record->uses_count,
            'expires' => $record->expires_at !== null ? self::isoDate($record->expires_at) : 'Never',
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
            ['label' => 'Total coupons', 'value' => Coupon::query()->count(), 'kind' => 'count'],
            ['label' => 'Active', 'value' => Coupon::query()->where('is_active', true)->count(), 'kind' => 'count'],
        ];
    }
}
