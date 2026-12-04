<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Banner;
use App\Models\User;
use App\Services\ContentService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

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
        return 'Homepage banners, their order and the dates they show.';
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

    public function actions(Model $record, User $viewer): array
    {
        return self::isRole($viewer, 'operations')
            ? [$record->is_active ? self::action('turn_off', 'Turn off', false) : self::action('turn_on', 'Turn on', false),
                self::action('move', 'Change order', false, [self::field('position', 'Order', 'number')])]
            : [];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);
        $content = app(ContentService::class);

        return match ($action) {
            'turn_off', 'turn_on' => tap('Banner updated.', fn () => $content->saveBanner($actor, ['is_active' => $action === 'turn_on'], $record)),
            'move' => tap('Banner moved.', fn () => $content->saveBanner($actor, ['position' => max(0, (int) self::input($input, 'position', 5))], $record)),
            default => parent::act($record, $action, $input, $actor),
        };
    }

    public function creator(User $viewer): ?array
    {
        return self::isRole($viewer, 'operations') ? ['label' => 'New banner', 'fields' => [
            self::field('title', 'Headline'),
            self::field('subtitle', 'Line under it', 'text', null, false),
            self::field('link_url', 'Link (a page on this site, starting with /)', 'text', null, false),
            self::field('starts_on', 'Show from', 'date', null, false),
            self::field('ends_on', 'Show until', 'date', null, false),
        ]] : null;
    }

    public function create(array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);
        $link = trim((string) ($input['link_url'] ?? ''));

        if ($link !== '' && ! str_starts_with($link, '/')) {
            throw ValidationException::withMessages(['link_url' => 'Link to a page on this site, starting with /.']);
        }

        $starts = trim((string) ($input['starts_on'] ?? ''));
        $ends = trim((string) ($input['ends_on'] ?? ''));

        app(ContentService::class)->saveBanner($actor, [
            'title' => self::input($input, 'title', 120),
            'subtitle' => mb_substr(trim((string) ($input['subtitle'] ?? '')), 0, 200) ?: null,
            'link_url' => $link === '' ? null : mb_substr($link, 0, 255),
            'placement' => 'home_hero',
            'position' => (int) Banner::query()->max('position') + 1,
            'is_active' => false,
            'starts_on' => $starts === '' ? null : $starts,
            'ends_on' => $ends === '' ? null : $ends,
        ]);

        return 'Banner added. It is off until you turn it on.';
    }
}
