<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\UserRole;
use App\Models\CaseAttachment;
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
        return SupportCase::query()->with(['user:id,name', 'assignee:id,name'])
            ->orderByRaw("case status when 'open' then 0 when 'investigating' then 1 when 'awaiting_customer' then 2 when 'resolved' then 3 else 4 end")
            ->orderByRaw('case when due_at is null then 1 else 0 end')->orderBy('due_at')->latest('id');
    }

    public function columns(): array
    {
        return [self::col('subject', 'Subject'), self::col('from', 'From'), self::col('category', 'About'), self::col('owner', 'Handled by'),
            self::col('priority', 'Priority'), self::col('status', 'Status', 'status'), self::col('due', 'Answer due', 'datetime'), self::col('opened', 'Opened', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'subject' => ($record->reference ? $record->reference.' · ' : '').$record->subject,
            'from' => $record->user->name,
            'category' => SupportService::CATEGORIES[$record->category] ?? 'Something else',
            'owner' => $record->assignee->name ?? 'Unassigned',
            'priority' => $record->priority === 'high' ? 'High' : 'Normal',
            'status' => $record->isOverdue() ? 'overdue' : $record->status,
            'due' => self::isoDate($record->due_at),
            'opened' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [
            ['id' => 'status', 'label' => 'Status', 'options' => self::options(SupportService::STATUSES + ['overdue' => 'Overdue'])],
            ['id' => 'category', 'label' => 'About', 'options' => self::options(SupportService::CATEGORIES)],
            ['id' => 'owner', 'label' => 'Handled by', 'options' => self::options(['me' => 'Me', 'none' => 'Unassigned'])],
        ];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (($chosen['status'] ?? null) === 'overdue') {
            $query->whereNotIn('status', ['resolved', 'closed'])->whereNotNull('due_at')->where('due_at', '<', now());
        } elseif (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }

        if (isset($chosen['category'])) {
            $query->where('category', $chosen['category']);
        }

        match ($chosen['owner'] ?? null) {
            'me' => $query->where('assigned_to', request()->user()?->id),
            'none' => $query->whereNull('assigned_to'),
            default => null,
        };
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where(fn (Builder $q) => $q->where('subject', 'like', "%{$term}%")->orWhere('reference', 'like', "%{$term}%"));
    }

    public function summary(User $viewer): array
    {
        $live = fn () => SupportCase::query()->whereNotIn('status', ['resolved', 'closed']);

        return [
            ['label' => 'Open', 'value' => SupportCase::query()->where('status', 'open')->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Overdue', 'value' => $live()->whereNotNull('due_at')->where('due_at', '<', now())->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Unassigned', 'value' => $live()->whereNull('assigned_to')->count(), 'kind' => 'count'],
            ['label' => 'Resolved in 30 days', 'value' => SupportCase::query()->where('status', 'resolved')->where('resolved_at', '>=', now()->subDays(30))->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return SupportCase::query()->with(['user', 'assignee', 'attachments', 'replies.user', 'replies.attachments'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $contact = $viewer->role !== UserRole::Finance;
        $files = fn (SupportCase|SupportCaseReply $owner): array => $owner->attachments->map(fn (CaseAttachment $file): array => ['label' => 'Attachment: '.$file->original_name, 'href' => '/attachments/'.$file->id])->all();
        $replyFiles = [];

        foreach ($record->replies as $reply) {
            $replyFiles = [...$replyFiles, ...$files($reply)];
        }

        return [
            'title' => $record->subject,
            'subtitle' => ($record->reference ?? '').' · From '.$record->user->name.($contact && $record->user->email ? ' · '.$record->user->email : ''),
            'status' => $record->isOverdue() ? 'overdue' : $record->status,
            'facts' => [
                ['Message', $record->message, 'text'],
                ['About', SupportService::CATEGORIES[$record->category] ?? 'Something else', 'text'],
                ['Priority', $record->priority === 'high' ? 'High' : 'Normal', 'text'],
                ['Handled by', $record->assignee->name ?? 'Unassigned', 'text'],
                ['First answer', $record->first_response_at === null ? 'Not yet' : self::isoDate($record->first_response_at), $record->first_response_at === null ? 'text' : 'datetime'],
                ['Answer due', self::isoDate($record->due_at), 'datetime'],
            ],
            'links' => array_merge(
                $record->order_id === null ? [] : [['label' => 'Open the order', 'section' => 'orders', 'record' => (string) $record->order_id]],
                $files($record),
                $replyFiles,
            ),
            'timeline' => $record->replies->map(fn (SupportCaseReply $r): array => [
                'at' => self::isoDate($r->created_at),
                'text' => $r->is_internal ? 'Internal note (staff only)' : ($r->user_id === $record->user_id ? 'Customer wrote' : 'Reply sent'),
                'by' => $r->user->name ?? '—', 'note' => $r->body,
            ])->values()->all(),
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'support')) {
            return [];
        }

        $agents = User::query()->whereIn('role', [UserRole::Support, UserRole::Superadmin])->whereNull('closed_at')->orderBy('name')->pluck('name', 'id')->all();

        return [
            self::action('reply', 'Reply', false, [self::field('body', 'Reply to the user', 'textarea')], false, 'The customer sees this reply and is notified. Use an internal note for anything private.'),
            self::action('note', 'Internal note', false, [self::field('body', 'Note for staff only', 'textarea')], false, 'Private to staff. The customer cannot see this note and is not notified.'),
            self::action('status', 'Change status', false, [self::field('status', 'Status', 'select', self::options(SupportService::STATUSES))]),
            self::action('assign', 'Assign', false, [self::field('agent', 'Support agent', 'select', self::options(array_combine(array_map('strval', array_keys($agents)), array_values($agents))))]),
            self::action('take', 'Take this ticket', false),
        ];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'support'), 403);
        $service = app(SupportService::class);

        return match ($action) {
            'reply' => tap('Reply sent.', fn () => $service->reply($record, $actor, self::input($input, 'body', 5000))),
            'note' => tap('Note added.', fn () => $service->reply($record, $actor, self::input($input, 'body', 5000), true)),
            'status' => tap('Status changed.', fn () => $service->update($record, $actor, self::input($input, 'status', 20), $record->assigned_to, null)),
            'assign' => tap('Ticket assigned.', fn () => $service->update($record, $actor, $record->status, (int) self::input($input, 'agent', 20), null)),
            'take' => tap('You now handle this ticket.', fn () => $service->update($record, $actor, $record->status, $actor->id, null)),
            default => parent::act($record, $action, $input, $actor),
        };
    }
}
