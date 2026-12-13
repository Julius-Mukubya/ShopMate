<?php

namespace App\Services;

use App\Models\AdminAction;
use App\Models\ContentReport;
use App\Models\ModerationAction;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Models\User;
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

    public function report(?User $reporter, string $subjectType, int $subjectId, string $reason, ?string $details): ContentReport
    {
        $class = self::SUBJECTS[$subjectType] ?? null;

        if ($class === null || ! $class::query()->whereKey($subjectId)->exists()) {
            throw ValidationException::withMessages(['subject' => 'What you reported could not be found.']);
        }

        if (! array_key_exists($reason, self::REASONS)) {
            throw ValidationException::withMessages(['reason' => 'Choose a reason.']);
        }

        if ($reporter !== null && ContentReport::query()->where('reporter_id', $reporter->id)
            ->where('subject_type', $subjectType)->where('subject_id', $subjectId)->where('status', 'open')->exists()) {
            throw ValidationException::withMessages(['subject' => 'You have already reported this. Our team will look at it.']);
        }

        return ContentReport::query()->create([
            'reporter_id' => $reporter?->id, 'subject_type' => $subjectType, 'subject_id' => $subjectId,
            'reason' => $reason, 'details' => $details, 'status' => 'open',
        ]);
    }

    /** Closes a report, saying what was done. */
    public function resolve(ContentReport $report, User $actor, string $outcome, string $note): void
    {
        if (! in_array($outcome, ['actioned', 'dismissed'], true)) {
            throw ValidationException::withMessages(['outcome' => 'Choose actioned or dismissed.']);
        }

        DB::transaction(function () use ($report, $actor, $outcome, $note): void {
            $locked = ContentReport::query()->whereKey($report->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'open') {
                throw ValidationException::withMessages(['report' => 'This report is already closed.']);
            }

            $locked->update(['status' => $outcome, 'resolved_by' => $actor->id, 'resolved_at' => now(), 'resolution_note' => $note]);
            ModerationAction::query()->create([
                'actor_id' => $actor->id, 'subject_type' => $locked->subject_type, 'subject_id' => $locked->subject_id,
                'action' => $outcome === 'actioned' ? 'report_actioned' : 'report_dismissed', 'reason' => $note, 'content_report_id' => $locked->id,
            ]);
            AdminAction::record($actor, 'report_resolved', null, ['outcome' => $outcome, 'subject' => $locked->subject_type.' #'.$locked->subject_id], $locked, $note);
        });
    }
}
