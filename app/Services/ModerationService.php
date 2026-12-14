<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\ContentReport;
use App\Models\ContentReportEvent;
use App\Models\ModerationAction;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Reports from users and what moderators did about them. */
class ModerationService
{
    public const SUBJECTS = ['product' => Product::class, 'review' => ProductReview::class, 'shop' => SellerProfile::class, 'user' => User::class, 'request' => SourcingRequest::class];

    public const REASONS = [
        'counterfeit' => 'Fake or counterfeit',
        'prohibited' => 'Prohibited item',
        'misleading' => 'Misleading information',
        'offensive' => 'Offensive content',
        'fraud' => 'Scam or fraud',
        'other' => 'Something else',
    ];

    /** What a person can report about the platform itself, as opposed to a piece of content. */
    public const PLATFORM_REASONS = [
        'broken_page' => 'A page or feature is broken',
        'wrong_info' => 'Incorrect product information',
        'technical' => 'Technical error',
        'suspicious' => 'Suspicious activity',
        'misuse' => 'Misuse of the marketplace',
        'other' => 'Another problem with Aire',
    ];

    public const STATUS_LABELS = ['open' => 'New', 'reviewing' => 'Being reviewed', 'actioned' => 'Dealt with', 'dismissed' => 'Dismissed'];

    /** Staff who handle reports. */
    public static function isReviewer(User $user): bool
    {
        return in_array($user->role, [UserRole::Superadmin, UserRole::Operations, UserRole::Support], true);
    }

    /**
     * @param  iterable<UploadedFile>  $files
     */
    public function report(?User $reporter, string $subjectType, int $subjectId, string $reason, ?string $details, iterable $files = [], ?string $pageUrl = null): ContentReport
    {
        $platform = $subjectType === 'platform';

        if ($platform) {
            if (! array_key_exists($reason, self::PLATFORM_REASONS)) {
                throw ValidationException::withMessages(['reason' => 'Choose what went wrong.']);
            }

            if (mb_strlen(trim((string) $details)) < 10) {
                throw ValidationException::withMessages(['details' => 'Describe the problem in at least a few words.']);
            }

            $subjectId = 0;
        } else {
            $class = self::SUBJECTS[$subjectType] ?? null;

            if ($class === null || ! $class::query()->whereKey($subjectId)->exists()) {
                throw ValidationException::withMessages(['subject' => 'What you reported could not be found.']);
            }

            if (! array_key_exists($reason, self::REASONS)) {
                throw ValidationException::withMessages(['reason' => 'Choose a reason.']);
            }
        }

        if (! $platform && $reporter !== null && ContentReport::query()->where('reporter_id', $reporter->id)
            ->where('subject_type', $subjectType)->where('subject_id', $subjectId)->whereIn('status', ['open', 'reviewing'])->exists()) {
            throw ValidationException::withMessages(['subject' => 'You have already reported this. Our team will look at it.']);
        }

        $report = DB::transaction(function () use ($reporter, $subjectType, $subjectId, $reason, $details, $files, $pageUrl): ContentReport {
            $report = ContentReport::query()->create([
                'reporter_id' => $reporter?->id, 'subject_type' => $subjectType, 'subject_id' => $subjectId,
                'reason' => $reason, 'details' => $details, 'status' => 'open',
                'page_url' => $pageUrl !== null ? mb_substr($pageUrl, 0, 500) : null,
            ]);
            $this->event($report, $reporter, 'created', null);
            app(CaseAttachmentService::class)->store($files, $report, $reporter);

            return $report;
        });

        $label = $platform ? self::PLATFORM_REASONS[$reason] : self::REASONS[$reason];

        foreach ($this->reviewers() as $reviewer) {
            if ($reviewer->id !== $reporter?->id) {
                $reviewer->notify(new AppNotice('issues', "New report {$report->reference}", $label, '/admin/'.($reviewer->role === UserRole::Superadmin ? 'dashboard' : $reviewer->role->value).'?section=reported&record='.$report->id));
            }
        }

        return $report;
    }

    public function event(ContentReport $report, ?User $by, string $kind, ?string $body): ContentReportEvent
    {
        return ContentReportEvent::query()->create(['content_report_id' => $report->id, 'user_id' => $by?->id, 'kind' => $kind, 'body' => $body]);
    }

    /** A staff-only note. The reporter never sees it. */
    public function note(ContentReport $report, User $actor, string $body): void
    {
        abort_unless(self::isReviewer($actor), 403);
        $this->event($report, $actor, 'note', $body);
        AdminAction::record($actor, 'report_note_added', null, ['report' => $report->reference], $report);
    }

    public function assign(ContentReport $report, User $actor, int $assigneeId): void
    {
        abort_unless(self::isReviewer($actor), 403);
        $assignee = User::query()->find($assigneeId);

        if (! $assignee instanceof User || ! self::isReviewer($assignee)) {
            throw ValidationException::withMessages(['assigned_to' => 'A report can only be given to a member of staff who handles reports.']);
        }

        if ($report->assigned_to === $assignee->id) {
            return;
        }

        $report->update(['assigned_to' => $assignee->id]);
        $this->event($report, $actor, 'assignment', 'Given to '.$assignee->name);
        AdminAction::record($actor, 'report_assigned', null, ['report' => $report->reference, 'to' => $assignee->id], $report);

        if ($assignee->id !== $actor->id) {
            $assignee->notify(new AppNotice('issues', "Report {$report->reference} assigned to you", $report->isPlatform() ? (self::PLATFORM_REASONS[$report->reason] ?? $report->reason) : (self::REASONS[$report->reason] ?? $report->reason), '/admin/'.($assignee->role === UserRole::Superadmin ? 'dashboard' : $assignee->role->value).'?section=reported&record='.$report->id));
        }
    }

    /** Moves a new report to "being reviewed" and takes it for the person who did so. */
    public function startReview(ContentReport $report, User $actor): void
    {
        abort_unless(self::isReviewer($actor), 403);

        if ($report->status !== 'open') {
            throw ValidationException::withMessages(['report' => 'This report is already being reviewed or closed.']);
        }

        $report->update(['status' => 'reviewing', 'assigned_to' => $report->assigned_to ?? $actor->id]);
        $this->event($report, $actor, 'status', 'Being reviewed');
        $this->tellReporter($report, "Your report {$report->reference} is being reviewed", 'A member of our team is looking at it.');
    }

    /** @return Collection<int, User> */
    private function reviewers(): Collection
    {
        $query = fn (array $roles) => User::query()->whereIn('role', $roles)->whereNull('closed_at')->whereNull('suspended_at')->get();
        $staff = $query([UserRole::Support, UserRole::Operations]);

        return $staff->isNotEmpty() ? $staff : $query([UserRole::Superadmin]);
    }

    private function tellReporter(ContentReport $report, string $title, string $message): void
    {
        $report->reporter?->notify(new AppNotice('issues', $title, $message, '/reports/'.$report->id));
    }

    /** Closes a report, saying what was done. */
    public function resolve(ContentReport $report, User $actor, string $outcome, string $note): void
    {
        if (! in_array($outcome, ['actioned', 'dismissed'], true)) {
            throw ValidationException::withMessages(['outcome' => 'Choose actioned or dismissed.']);
        }

        DB::transaction(function () use ($report, $actor, $outcome, $note): void {
            $locked = ContentReport::query()->whereKey($report->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->status, ['open', 'reviewing'], true)) {
                throw ValidationException::withMessages(['report' => 'This report is already closed.']);
            }

            $locked->update(['status' => $outcome, 'resolved_by' => $actor->id, 'resolved_at' => now(), 'resolution_note' => $note]);
            ModerationAction::query()->create([
                'actor_id' => $actor->id, 'subject_type' => $locked->subject_type, 'subject_id' => $locked->subject_id,
                'action' => $outcome === 'actioned' ? 'report_actioned' : 'report_dismissed', 'reason' => $note, 'content_report_id' => $locked->id,
            ]);
            AdminAction::record($actor, 'report_resolved', null, ['outcome' => $outcome, 'subject' => $locked->subject_type.' #'.$locked->subject_id], $locked, $note);
            $this->event($locked, $actor, 'resolution', ($outcome === 'actioned' ? 'Dealt with. ' : 'Dismissed. ').$note);
            $report->setRawAttributes($locked->getAttributes(), true);
        });

        $this->tellReporter($report, "Your report {$report->reference} was ".($outcome === 'actioned' ? 'dealt with' : 'reviewed'), $outcome === 'actioned' ? 'Thank you for helping keep Aire safe. Open the report to see what was decided.' : 'We looked at it and took no action. Open the report to read why.');
    }
}
