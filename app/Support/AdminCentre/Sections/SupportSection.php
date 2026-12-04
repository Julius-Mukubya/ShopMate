<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\UserRole;
use App\Models\SupportCase;
use App\Models\SupportCaseReply;
use App\Models\User;
use App\Services\SupportService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<SupportCase> */
class SupportSection extends Section
{
    public function viewers(): array
    {
        return ['support'];
    }

    public function title(): string
    {
        return 'Support Tickets';
    }

    public function description(): string
    {
        return 'Questions and problems from users, with replies and internal notes.';
    }

    public function empty(): string
    {
        return 'No support tickets.';
    }

    protected function query(Request $request): Builder
    {
        return SupportCase::query()->with('user:id,name')
            ->orderByRaw("case status when 'open' then 0 when 'investigating' then 1 else 2 end")->latest('id');
    }

    public function columns(): array
    {
        return [self::col('subject', 'Subject'), self::col('from', 'From'), self::col('priority', 'Priority'),
            self::col('status', 'Status', 'status'), self::col('opened', 'Opened', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'subject' => $record->subject,
            'from' => $record->user->name,
            'priority' => $record->priority === 'high' ? 'High' : 'Normal',
            'status' => $record->status,
            'opened' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['open' => 'Open', 'investigating' => 'Being looked at', 'resolved' => 'Resolved'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('subject', 'like', "%{$term}%");
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Open', 'value' => SupportCase::query()->where('status', 'open')->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Being looked at', 'value' => SupportCase::query()->where('status', 'investigating')->count(), 'kind' => 'count'],
            ['label' => 'Resolved in 30 days', 'value' => SupportCase::query()->where('status', 'resolved')->where('updated_at', '>=', now()->subDays(30))->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return SupportCase::query()->with(['user', 'replies.user'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $contact = $viewer->role !== UserRole::Finance;

        return [
            'title' => $record->subject,
            'subtitle' => 'From '.$record->user->name.($contact && $record->user->email ? ' · '.$record->user->email : ''),
            'status' => $record->status,
            'facts' => [['Message', $record->message, 'text'], ['Priority', $record->priority === 'high' ? 'High' : 'Normal', 'text']],
            'links' => $record->order_id === null ? [] : [['label' => 'Open the order', 'section' => 'orders', 'record' => (string) $record->order_id]],
            'timeline' => $record->replies->map(fn (SupportCaseReply $r): array => [
                'at' => self::isoDate($r->created_at), 'text' => $r->is_internal ? 'Internal note' : 'Reply', 'by' => $r->user->name ?? '—', 'note' => $r->body,
            ])->values()->all(),
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'support')) {
            return [];
        }

        return [
            self::action('reply', 'Reply', false, [self::field('body', 'Reply to the user', 'textarea')]),
            self::action('note', 'Internal note', false, [self::field('body', 'Note for staff only', 'textarea')]),
            self::action('status', 'Change status', false, [self::field('status', 'Status', 'select', self::options(['open' => 'Open', 'investigating' => 'Being looked at', 'resolved' => 'Resolved']))]),
        ];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'support'), 403);
        $service = app(SupportService::class);

        return match ($action) {
            'reply' => tap('Reply sent.', fn () => $service->reply($record, $actor, self::input($input, 'body', 5000))),
            'note' => tap('Note added.', fn () => $service->reply($record, $actor, self::input($input, 'body', 5000), true)),
            'status' => tap('Status changed.', fn () => $service->update($record, $actor, self::input($input, 'status', 20), $actor->id, null)),
            default => parent::act($record, $action, $input, $actor),
        };
    }
}
