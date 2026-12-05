<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

/**
 * The viewer's own in-app notices.
 *
 * @extends Section<DatabaseNotification>
 */
class NotificationsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support', 'finance'];
    }

    public function title(): string
    {
        return 'Notifications';
    }

    public function description(): string
    {
        return 'Your in-app notices. Email and SMS are not sent.';
    }

    public function empty(): string
    {
        return 'No notifications.';
    }

    protected function query(Request $request): Builder
    {
        $user = $request->user();

        return DatabaseNotification::query()
            ->where('notifiable_type', (new User)->getMorphClass())
            ->where('notifiable_id', $user instanceof User ? $user->id : 0)
            ->latest();
    }

    public function columns(): array
    {
        return [self::col('title', 'Notice'), self::col('body', 'Details'), self::col('status', 'Read', 'status'), self::col('at', 'When', 'datetime')];
    }

    protected function row(Model $record): array
    {
        $data = (array) $record->data;

        return [
            'id' => (string) $record->id,
            'title' => (string) ($data['title'] ?? 'Notice'),
            'body' => (string) ($data['message'] ?? $data['body'] ?? ''),
            'status' => $record->read_at === null ? 'unread' : 'read',
            'at' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'read', 'label' => 'Read', 'options' => self::options(['unread' => 'Unread', 'read' => 'Read'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        match ($chosen['read'] ?? null) {
            'unread' => $query->whereNull('read_at'),
            'read' => $query->whereNotNull('read_at'),
            default => null,
        };
    }

    public function find(string $id): ?Model
    {
        return $this->query(request())->whereKey($id)->first();
    }

    public function detail(Model $record, User $viewer): array
    {
        $row = $this->row($record);
        $url = ((array) $record->data)['url'] ?? null;

        return [
            'title' => $row['title'],
            'status' => $row['status'],
            'facts' => [['Details', $row['body'], 'text'], ['When', $row['at'], 'datetime']],
            'links' => is_string($url) && str_starts_with($url, '/') ? [['label' => 'Open', 'href' => $url]] : [],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        return $record->read_at === null ? [self::action('read', 'Mark as read', false)] : [];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        if ($action === 'read') {
            $record->markAsRead();

            return 'Marked as read.';
        }

        return parent::act($record, $action, $input, $actor);
    }
}
