<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Announcement;
use App\Models\User;
use App\Services\ContentService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<Announcement> */
class AnnouncementsSection extends Section
{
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
        return 'Messages to groups of users, sent once as in-app notices. Email and SMS are not sent.';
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
            ['label' => 'Sent', 'value' => (int) ($by['published'] ?? 0), 'kind' => 'count'],
        ];
    }

    public function columns(): array
    {
        return [self::col('title', 'Title'), self::col('audience', 'For'), self::col('recipients', 'Sent to', 'count'),
            self::col('status', 'Status', 'status'), self::col('sent', 'Sent', 'datetime')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'title' => $record->title,
            'audience' => ContentService::AUDIENCES[$record->audience] ?? $record->audience,
            'recipients' => $record->recipients_count,
            'status' => $record->status,
            'sent' => self::isoDate($record->published_at),
        ];
    }

    public function find(string $id): ?Model
    {
        return Announcement::query()->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => $record->title,
            'subtitle' => 'For '.(ContentService::AUDIENCES[$record->audience] ?? $record->audience),
            'status' => $record->status,
            'facts' => [['Message', $record->body, 'text'], ['Sent to', $record->recipients_count, 'count'], ['Sent', self::isoDate($record->published_at), 'datetime']],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        return self::isRole($viewer, 'operations', 'support') && $record->status === 'draft'
            ? [self::action('publish', 'Send now', false, [], false, 'Sends an in-app notice to everyone in the audience. This happens once and cannot be undone.')]
            : [];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations', 'support'), 403);

        if ($action === 'publish') {
            app(ContentService::class)->publish($record, $actor);

            return 'Announcement sent.';
        }

        return parent::act($record, $action, $input, $actor);
    }

    public function creator(User $viewer): ?array
    {
        return self::isRole($viewer, 'operations', 'support') ? ['label' => 'New announcement', 'fields' => [
            self::field('title', 'Title'),
            self::field('body', 'Message', 'textarea'),
            self::field('audience', 'For', 'select', self::options(ContentService::AUDIENCES)),
        ]] : null;
    }

    public function create(array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations', 'support'), 403);
        app(ContentService::class)->saveAnnouncement($actor, self::input($input, 'title', 150), self::input($input, 'body', 2000), self::input($input, 'audience', 20));

        return 'Draft saved. Open it to send.';
    }
}
