<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Announcement;
use App\Models\User;
use App\Services\AnnouncementService;
use App\Support\AdminCentre\Section;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<Announcement> */
class AnnouncementsSection extends Section
{
    private const ZONE = 'Africa/Kampala';

    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return 'Announcements';
    }

    public function description(): string
    {
        return 'Messages for chosen groups of users. They appear as cards in the app between their start and end, and each person is told once. Email and SMS are not sent.';
    }

    public function empty(): string
    {
        return 'No announcements yet.';
    }

    protected function query(Request $request): Builder
    {
        return Announcement::query()->latest('id');
    }

    public function summary(User $viewer): array
    {
        $by = Announcement::query()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');

        return [
            ['label' => 'Drafts', 'value' => (int) ($by['draft'] ?? 0), 'kind' => 'count'],
            ['label' => 'Scheduled', 'value' => (int) ($by['scheduled'] ?? 0), 'kind' => 'count'],
            ['label' => 'Showing now', 'value' => Announcement::query()->live()->count(), 'kind' => 'count', 'tone' => 'good'],
            ['label' => 'Archived', 'value' => (int) ($by['archived'] ?? 0), 'kind' => 'count'],
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['draft' => 'Draft', 'scheduled' => 'Scheduled', 'published' => 'Published', 'archived' => 'Archived'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('title', 'like', "%{$term}%");
    }

    public function columns(): array
    {
        return [self::col('title', 'Title'), self::col('audience', 'For'), self::col('recipients', 'Told', 'count'),
            self::col('status', 'Status', 'status'), self::col('starts', 'Starts', 'datetime'), self::col('ends', 'Ends', 'datetime')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'title' => $record->title,
            'audience' => $this->audienceLabel($record),
            'recipients' => $record->recipients_count,
            'status' => $this->status($record),
            'starts' => self::isoDate($record->starts_at ?? $record->published_at),
            'ends' => self::isoDate($record->ends_at),
        ];
    }

    private function status(Announcement $record): string
    {
        return $record->status === 'published' && ! $record->isLive()
            ? ($record->ends_at !== null && $record->ends_at->isPast() ? 'expired' : 'published')
            : $record->status;
    }

    private function audienceLabel(Announcement $record): string
    {
        return collect($record->groups())->map(fn (string $key): string => Announcement::GROUPS[$key]['label'])->implode(', ') ?: 'Nobody';
    }

    public function find(string $id): ?Model
    {
        return Announcement::query()->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => $record->title,
            'status' => $this->status($record),
            'facts' => array_values(array_filter([
                ['Message', $record->body, 'text'],
                ['For', $this->audienceLabel($record), 'text'],
                ['Starts', $record->starts_at === null ? 'When it is published' : self::isoDate($record->starts_at), $record->starts_at === null ? 'text' : 'datetime'],
                ['Ends', $record->ends_at === null ? 'It does not end' : self::isoDate($record->ends_at), $record->ends_at === null ? 'text' : 'datetime'],
                $record->link_url === null ? null : ['Link', $record->link_url.($record->link_label ? ' ('.$record->link_label.')' : ''), 'text'],
                ['Told', (string) $record->recipients_count, 'text'],
            ])),
            'links' => [],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'operations', 'support')) {
            return [];
        }

        return match ($record->status) {
            'draft', 'scheduled' => [
                self::action('edit', 'Edit', false, $this->fields($record)),
                self::action('publish', $record->status === 'scheduled' ? 'Publish now' : 'Publish', false, [], false, 'Publishing tells everyone it is for. It starts at the start time if one is set.'),
                self::action('archive', 'Archive', false),
            ],
            'published' => [
                self::action('edit', 'Edit', false, $this->fields($record)),
                self::action('archive', 'Archive', false, [], false, 'It stops showing. People already told keep their notice.'),
            ],
            'archived' => [self::action('restore', 'Restore', false)],
            default => [],
        };
    }

    /** @return list<array<string, mixed>> */
    private function fields(?Announcement $record = null): array
    {
        $local = fn (?CarbonInterface $at): ?string => $at === null ? null : CarbonImmutable::instance($at)->setTimezone(self::ZONE)->format('Y-m-d\TH:i');

        return [
            self::field('title', 'Title', 'text', null, true, $record?->title),
            self::field('body', 'Message', 'textarea', null, true, $record?->body),
            self::field('audiences', 'For', 'checkboxes', self::options(collect(Announcement::GROUPS)->except('staff')->map(fn (array $g): string => $g['label'])->all()), true, $record === null ? null : implode(',', $this->editableGroups($record))),
            self::field('starts_at', 'Starts (optional, Kampala time)', 'datetime-local', null, false, $local($record?->starts_at)),
            self::field('ends_at', 'Ends (optional, Kampala time)', 'datetime-local', null, false, $local($record?->ends_at)),
            self::field('link_url', 'Link (optional: a page like /products, or an https address)', 'text', null, false, $record?->link_url),
            self::field('link_label', 'Link text (optional)', 'text', null, false, $record?->link_label),
        ];
    }

    /**
     * An older "all staff" announcement is shown as the four staff groups it covers.
     *
     * @return list<string>
     */
    private function editableGroups(Announcement $record): array
    {
        $groups = $record->groups();

        return array_values(array_unique(in_array('staff', $groups, true)
            ? [...array_diff($groups, ['staff']), 'operations', 'support', 'finance', 'superadmin']
            : $groups));
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations', 'support'), 403);
        $service = app(AnnouncementService::class);

        switch ($action) {
            case 'edit':
                $service->save($actor, $this->parse($input), $record);

                return 'Announcement saved.';
            case 'publish':
                $service->publish($record, $actor);
                $record->refresh();

                return $record->status === 'scheduled' ? 'Scheduled. It will go out at its start time.' : 'Published.';
            case 'archive':
                $service->archive($record, $actor);

                return 'Archived.';
            case 'restore':
                $service->restore($record, $actor);

                return 'Restored.';
        }

        return parent::act($record, $action, $input, $actor);
    }

    public function creator(User $viewer): ?array
    {
        return self::isRole($viewer, 'operations', 'support') ? ['label' => 'New announcement', 'fields' => $this->fields()] : null;
    }

    public function create(array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations', 'support'), 403);
        app(AnnouncementService::class)->save($actor, $this->parse($input));

        return 'Draft saved. Open it to publish.';
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array{title: string, body: string, audiences: list<string>, starts_at: string|null, ends_at: string|null, link_url: string|null, link_label: string|null}
     */
    private function parse(array $input): array
    {
        $time = function (string $key) use ($input): ?string {
            $raw = trim((string) ($input[$key] ?? ''));

            return $raw === '' ? null : CarbonImmutable::parse($raw, self::ZONE)->utc()->toDateTimeString();
        };
        $optional = fn (string $key): ?string => ($value = trim((string) ($input[$key] ?? ''))) === '' ? null : $value;

        return [
            'title' => self::input($input, 'title', 150),
            'body' => self::input($input, 'body', 5000),
            'audiences' => array_values(array_filter(explode(',', (string) ($input['audiences'] ?? '')))),
            'starts_at' => $time('starts_at'),
            'ends_at' => $time('ends_at'),
            'link_url' => $optional('link_url'),
            'link_label' => $optional('link_label'),
        ];
    }
}
