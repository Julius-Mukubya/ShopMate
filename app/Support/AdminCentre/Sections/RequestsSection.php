<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<SourcingRequest> */
class RequestsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return 'Buyer Requests';
    }

    public function description(): string
    {
        return 'What buyers asked for and the offers they got.';
    }

    public function empty(): string
    {
        return 'No buyer requests yet.';
    }

    protected function query(Request $request): Builder
    {
        return SourcingRequest::query()->with('buyer:id,name')->withCount('offers')->latest('id');
    }

    public function columns(): array
    {
        return [self::col('title', 'Request'), self::col('buyer', 'Buyer'), self::col('quantity', 'Quantity', 'count'),
            self::col('offers', 'Offers', 'count'), self::col('status', 'Status', 'status'), self::col('created', 'Asked', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'title' => $record->title,
            'buyer' => $record->buyer->name,
            'quantity' => $record->quantity,
            'offers' => (int) $record->getAttribute('offers_count'),
            'status' => $record->status,
            'created' => self::isoDate($record->created_at),
        ];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('title', 'like', "%{$term}%");
    }

    public function find(string $id): ?Model
    {
        return SourcingRequest::query()->with(['buyer', 'offers.user'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => $record->title,
            'subtitle' => 'Asked by '.$record->buyer->name,
            'status' => $record->status,
            'facts' => [
                ['Description', $record->description, 'text'],
                ['Quantity', $record->quantity, 'count'],
                ['Budget', trim(($record->budget_min ?? '').' – '.($record->budget_max ?? ''), ' –') ?: '—', 'text'],
            ],
            'tables' => [[
                'title' => 'Offers',
                'columns' => [self::col('from', 'From'), self::col('price', 'Unit price', 'money'), self::col('estimate', 'Delivery'), self::col('status', 'Status', 'status')],
                'rows' => $record->offers->map(fn (RequestOffer $o): array => [
                    'id' => (string) $o->id, 'from' => $o->user->name, 'price' => (float) $o->unit_price,
                    'estimate' => $o->delivery_estimate ?? '—', 'status' => $o->status,
                ])->values()->all(),
            ]],
        ];
    }
}
