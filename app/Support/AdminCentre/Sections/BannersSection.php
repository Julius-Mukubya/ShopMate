<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Banner;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<Banner> */
class BannersSection extends Section
{
    public function viewers(): array
    {
        return ['operations'];
    }

    public function title(): string
    {
        return 'Homepage Management';
    }

    public function description(): string
    {
        return 'Banners, featured products and shops, and featured campaigns for the homepage.';
    }

    public function empty(): string
    {
        return 'No banners. The homepage shows its built-in banner until one is added.';
    }

    protected function query(Request $request): Builder
    {
        return Banner::query()->orderBy('placement')->orderBy('position');
    }

    public function columns(): array
    {
        return [self::col('title', 'Banner'), self::col('link', 'Links to'), self::col('position', 'Order', 'count'),
            self::col('starts', 'From', 'date'), self::col('ends', 'Until', 'date'), self::col('status', 'Status', 'status')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'title' => $record->title,
            'link' => $record->link_url ?? '—',
            'position' => $record->position,
            'starts' => self::isoDate($record->starts_on),
            'ends' => self::isoDate($record->ends_on),
            'status' => $record->is_active ? 'active' : 'off',
        ];
    }

    public function find(string $id): ?Model
    {
        return Banner::query()->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => $record->title,
            'subtitle' => $record->subtitle,
            'status' => $record->is_active ? 'active' : 'off',
            'facts' => [['Links to', $record->link_url ?? '—', 'text'], ['Order', $record->position, 'count'],
                ['From', self::isoDate($record->starts_on), 'date'], ['Until', self::isoDate($record->ends_on), 'date']],
        ];
    }
}
