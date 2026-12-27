<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\GiftCard;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<GiftCard> */
class GiftCardsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'finance'];
    }

    public function title(): string
    {
        return 'Gift Cards';
    }

    public function description(): string
    {
        return 'Prepaid store-credit balances redeemable across orders.';
    }

    public function empty(): string
    {
        return 'No gift cards issued yet.';
    }

    protected function query(Request $request): Builder
    {
        return GiftCard::query()->latest('id');
    }

    public function columns(): array
    {
        return [
            self::col('code', 'Code'),
            self::col('initial', 'Initial', 'count'),
            self::col('remaining', 'Remaining', 'count'),
            self::col('expires', 'Expires', 'date'),
            self::col('status', 'Status', 'status'),
        ];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'code' => $record->code,
            'initial' => $record->initial_balance,
            'remaining' => $record->remaining_balance,
            'expires' => $record->expires_at !== null ? self::isoDate($record->expires_at) : 'Never',
            'status' => $record->isRedeemable() ? 'active' : 'inactive',
        ];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('code', 'like', "%{$term}%");
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Issued', 'value' => GiftCard::query()->count(), 'kind' => 'count'],
            ['label' => 'Redeemable', 'value' => GiftCard::query()->where('is_active', true)->where('remaining_balance', '>', 0)->count(), 'kind' => 'count'],
        ];
    }
}
