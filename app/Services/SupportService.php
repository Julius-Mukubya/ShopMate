<?php

namespace App\Services;

use App\Models\AdminAction;
use App\Models\SupportCase;
use App\Models\SupportCaseReply;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Validation\ValidationException;

/** Replies, internal notes and status changes on support cases. */
class SupportService
{
    public const STATUSES = ['open', 'investigating', 'resolved'];

    public function reply(SupportCase $case, User $author, string $body, bool $internal = false): SupportCaseReply
    {
        $staff = $author->isStaff();
        abort_unless($staff || $case->user_id === $author->id, 403);

        if ($internal && ! $staff) {
            abort(403);
        }

        $reply = SupportCaseReply::query()->create([
            'support_case_id' => $case->id, 'user_id' => $author->id, 'body' => $body, 'is_internal' => $internal,
        ]);

        if ($staff && ! $internal) {
            $case->user->notify(new AppNotice('messages', "Reply to “{$case->subject}”", mb_substr($body, 0, 200), '/support'));
        }

        return $reply;
    }

    public function update(SupportCase $case, User $staff, string $status, ?int $assignTo, ?string $note): void
    {
        if (! in_array($status, self::STATUSES, true)) {
            throw ValidationException::withMessages(['status' => 'Choose a status.']);
        }

        $before = ['status' => $case->status, 'assigned_to' => $case->assigned_to];
        $case->update(['status' => $status, 'assigned_to' => $assignTo ?? $case->assigned_to]);

        AdminAction::record($staff, 'support_case_updated', $case->user, ['before' => $before, 'after' => ['status' => $status, 'assigned_to' => $case->assigned_to]], $case, $note);
    }
}
