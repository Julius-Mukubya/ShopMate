<?php

namespace App\Support\AdminCentre\Sections;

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
        $query = ContentReport::query()->with('reporter:id,name')->latest('id');

        return $this->everything ? $query : $query->where('status', 'open');
    }

    public function columns(): array
    {
        return [self::col('subject', 'Reported'), self::col('reason', 'Reason'), self::col('reporter', 'By'),
            self::col('status', 'Status', 'status'), self::col('reported', 'When', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'subject' => ucfirst($record->subject_type).' #'.$record->subject_id,
            'reason' => ModerationService::REASONS[$record->reason] ?? $record->reason,
            'reporter' => $record->reporter->name ?? 'Visitor',
            'status' => $record->status,
            'reported' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'type', 'label' => 'What', 'options' => self::options(['product' => 'Products', 'review' => 'Reviews', 'shop' => 'Shops', 'user' => 'Accounts', 'request' => 'Buyer requests'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['type'])) {
            $query->where('subject_type', $chosen['type']);
        }
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Open reports', 'value' => ContentReport::query()->where('status', 'open')->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Actioned', 'value' => ContentReport::query()->where('status', 'actioned')->count(), 'kind' => 'count'],
            ['label' => 'Dismissed', 'value' => ContentReport::query()->where('status', 'dismissed')->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return ContentReport::query()->with('reporter')->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $section = ['product' => 'products', 'review' => 'reviews', 'shop' => 'shops', 'user' => 'users', 'request' => 'requests'][$record->subject_type] ?? null;

        return [
            'title' => ucfirst($record->subject_type).' #'.$record->subject_id.' reported',
            'subtitle' => ModerationService::REASONS[$record->reason] ?? $record->reason,
            'status' => $record->status,
            'facts' => [['Details', $record->details ?? '—', 'text'], ['Resolution', $record->resolution_note ?? '—', 'text']],
            'links' => $section === null ? [] : [['label' => 'Open what was reported', 'section' => $section, 'record' => (string) $record->subject_id]],
            'timeline' => ModerationAction::query()->with('actor:id,name')->where('content_report_id', $record->id)->orderBy('id')->get()
                ->map(fn (ModerationAction $a): array => ['at' => self::isoDate($a->created_at), 'text' => str_replace('_', ' ', ucfirst($a->action)), 'by' => $a->actor->name ?? '—', 'note' => $a->reason])->all(),
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'operations', 'support') || $record->status !== 'open') {
            return [];
        }

        $actions = [self::action('dismiss', 'Dismiss'), self::action('actioned', 'Mark as dealt with')];

        if ($record->subject_type === 'review') {
            $actions[] = self::action('hide_review', 'Hide the review', true, [], true);
        }

        return $actions;
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations', 'support'), 403);
        $reason = self::reason($input);
        $service = app(ModerationService::class);

        switch ($action) {
            case 'dismiss':
                $service->resolve($record, $actor, 'dismissed', $reason);

                return 'Report dismissed.';
            case 'actioned':
                $service->resolve($record, $actor, 'actioned', $reason);

                return 'Report closed.';
            case 'hide_review':
                $review = ProductReview::query()->findOrFail($record->subject_id);
                app(ReviewService::class)->hide($review, $actor, $reason, $record->id);
                $service->resolve($record, $actor, 'actioned', $reason);

                return 'Review hidden.';
        }

        return parent::act($record, $action, $input, $actor);
    }
}
