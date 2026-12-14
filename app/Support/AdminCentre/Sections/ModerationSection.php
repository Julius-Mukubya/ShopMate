<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\UserRole;
use App\Models\ContentReport;
use App\Models\ModerationAction;
use App\Models\ProductReview;
use App\Models\User;
use App\Services\ModerationService;
use App\Services\ReviewService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<ContentReport> */
class ModerationSection extends Section
{
    public function __construct(private readonly bool $everything = false) {}

    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return $this->everything ? 'Reported Issues' : 'Content Moderation';
    }

    public function description(): string
    {
        return $this->everything ? 'Everything users reported, in one list.' : 'Reported products, reviews, shops and accounts, and what was done.';
    }

    public function empty(): string
    {
        return 'No reports. Users report content from product, review and shop pages.';
    }

    protected function query(Request $request): Builder
    {
        $query = ContentReport::query()->with(['reporter:id,name', 'assignee:id,name'])->latest('id');

        return $this->everything ? $query : $query->whereIn('status', ['open', 'reviewing'])->where('subject_type', '!=', 'platform');
    }

    public function columns(): array
    {
        return [self::col('subject', 'Reported'), self::col('reason', 'Reason'), self::col('reporter', 'By'), self::col('owner', 'Handled by'),
            self::col('status', 'Status', 'status'), self::col('reported', 'When', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'subject' => $record->isPlatform() ? ($record->reference ?? '').' · Platform problem' : ucfirst($record->subject_type).' #'.$record->subject_id,
            'reason' => $this->reasons($record)[$record->reason] ?? $record->reason,
            'reporter' => $record->reporter->name ?? 'Visitor',
            'owner' => $record->assignee->name ?? 'Unassigned',
            'status' => $record->status,
            'reported' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [
            ['id' => 'type', 'label' => 'What', 'options' => self::options(['platform' => 'Platform problems', 'product' => 'Products', 'review' => 'Reviews', 'shop' => 'Shops', 'user' => 'Accounts', 'request' => 'Buyer requests'])],
            ['id' => 'status', 'label' => 'Status', 'options' => self::options(ModerationService::STATUS_LABELS)],
            ['id' => 'owner', 'label' => 'Handled by', 'options' => self::options(['me' => 'Me', 'none' => 'Unassigned'])],
        ];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['type'])) {
            $query->where('subject_type', $chosen['type']);
        }

        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }

        match ($chosen['owner'] ?? null) {
            'me' => $query->where('assigned_to', request()->user()?->id),
            'none' => $query->whereNull('assigned_to'),
            default => null,
        };
    }

    /** @return array<string, string> */
    private function reasons(ContentReport $record): array
    {
        return $record->isPlatform() ? ModerationService::PLATFORM_REASONS : ModerationService::REASONS;
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'New reports', 'value' => ContentReport::query()->where('status', 'open')->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Being reviewed', 'value' => ContentReport::query()->where('status', 'reviewing')->count(), 'kind' => 'count'],
            ['label' => 'Actioned', 'value' => ContentReport::query()->where('status', 'actioned')->count(), 'kind' => 'count'],
            ['label' => 'Dismissed', 'value' => ContentReport::query()->where('status', 'dismissed')->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return ContentReport::query()->with(['reporter', 'assignee', 'attachments', 'events.user'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $section = ['product' => 'products', 'review' => 'reviews', 'shop' => 'shops', 'user' => 'users', 'request' => 'requests'][$record->subject_type] ?? null;
        $actions = ModerationAction::query()->with('actor:id,name')->where('content_report_id', $record->id)->orderBy('id')->get();
        $eventLabels = ['created' => 'Report received', 'note' => 'Internal note (staff only)', 'status' => 'Status changed', 'assignment' => 'Assignment', 'resolution' => 'Resolution (shown to the reporter)'];

        return [
            'title' => ($record->isPlatform() ? 'Platform problem' : ucfirst($record->subject_type).' #'.$record->subject_id.' reported').($record->reference ? ' · '.$record->reference : ''),
            'subtitle' => $this->reasons($record)[$record->reason] ?? $record->reason,
            'status' => $record->status,
            'facts' => array_values(array_filter([
                ['Details', $record->details ?? '—', 'text'],
                ['Reported by', $record->reporter->name ?? 'Visitor', 'text'],
                ['Handled by', $record->assignee->name ?? 'Unassigned', 'text'],
                $record->page_url === null ? null : ['Page', $record->page_url, 'text'],
                ['Resolution (shown to the reporter)', $record->resolution_note ?? '—', 'text'],
            ])),
            'links' => array_merge(
                $section === null ? [] : [['label' => 'Open what was reported', 'section' => $section, 'record' => (string) $record->subject_id]],
                $record->attachments->map(fn ($file): array => ['label' => 'Evidence: '.$file->original_name, 'href' => '/attachments/'.$file->id])->all(),
            ),
            'timeline' => $record->events->map(fn ($event): array => ['at' => self::isoDate($event->created_at), 'text' => $eventLabels[$event->kind] ?? $event->kind, 'by' => $event->user->name ?? '—', 'note' => (string) $event->body])
                ->concat($actions->map(fn (ModerationAction $a): array => ['at' => self::isoDate($a->created_at), 'text' => str_replace('_', ' ', ucfirst($a->action)), 'by' => $a->actor->name ?? '—', 'note' => $a->reason]))
                ->sortBy('at')->values()->all(),
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'operations', 'support')) {
            return [];
        }

        $staff = User::query()->whereIn('role', [UserRole::Support, UserRole::Operations, UserRole::Superadmin])->whereNull('closed_at')->orderBy('name')->pluck('name', 'id')->all();
        $actions = [self::action('note', 'Internal note', false, [self::field('body', 'Note for staff only', 'textarea')], false, 'Private to staff. The person who reported this never sees it, and neither does anyone else outside the team.')];

        if (in_array($record->status, ['open', 'reviewing'], true)) {
            if ($record->status === 'open') {
                $actions[] = self::action('review', 'Start reviewing', false);
            }

            $actions[] = self::action('assign', 'Assign', false, [self::field('staff', 'Staff member', 'select', self::options(array_combine(array_map('strval', array_keys($staff)), array_values($staff))))]);
            $actions[] = self::action('dismiss', 'Dismiss', true, [], false, 'The reason you write is sent to the person who reported this and shown on their report page. Do not include private staff details.');
            $actions[] = self::action('actioned', 'Mark as dealt with', true, [], false, 'The reason you write is sent to the person who reported this and shown on their report page. Do not include private staff details.');

            if ($record->subject_type === 'review') {
                $actions[] = self::action('hide_review', 'Hide the review', true, [], true, 'The reason is sent to the review’s author, who sees it. Use an internal note for anything private.');
            }
        }

        return $actions;
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations', 'support'), 403);
        $service = app(ModerationService::class);

        switch ($action) {
            case 'note':
                $service->note($record, $actor, self::input($input, 'body', 3000));

                return 'Note added.';
            case 'review':
                $service->startReview($record, $actor);

                return 'You are reviewing this report.';
            case 'assign':
                $service->assign($record, $actor, (int) self::input($input, 'staff', 20));

                return 'Report assigned.';
            case 'dismiss':
                $service->resolve($record, $actor, 'dismissed', self::reason($input));

                return 'Report dismissed.';
            case 'actioned':
                $service->resolve($record, $actor, 'actioned', self::reason($input));

                return 'Report closed.';
            case 'hide_review':
                $reason = self::reason($input);
                $review = ProductReview::query()->findOrFail($record->subject_id);
                app(ReviewService::class)->hide($review, $actor, $reason, $record->id);
                $service->resolve($record, $actor, 'actioned', $reason);

                return 'Review hidden.';
        }

        return parent::act($record, $action, $input, $actor);
    }
}
