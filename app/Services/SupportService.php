<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\SupportCase;
use App\Models\SupportCaseReply;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** The ticket lifecycle: opening, the conversation, status, ownership and who is told. */
class SupportService
{
    public const STATUSES = [
        'open' => 'Open',
        'investigating' => 'In progress',
        'awaiting_customer' => 'Awaiting your reply',
        'resolved' => 'Resolved',
        'closed' => 'Closed',
    ];

    public const CATEGORIES = [
        'orders' => 'Orders',
        'payments' => 'Payments',
        'account' => 'Account access',
        'products' => 'Products',
        'delivery' => 'Deliveries',
        'technical' => 'Technical problem',
        'other' => 'Something else',
    ];

    /** Who may work on tickets. Operations and finance see tickets about their own areas elsewhere, not here. */
    public static function isAgent(User $user): bool
    {
        return in_array($user->role, [UserRole::Support, UserRole::Superadmin], true);
    }

    /**
     * @param  array{category: string, subject: string, message: string, order_id?: int|null, priority?: string|null}  $data
     * @param  iterable<UploadedFile>  $files
     */
    public function open(User $user, array $data, iterable $files = []): SupportCase
    {
        if (! array_key_exists($data['category'], self::CATEGORIES)) {
            throw ValidationException::withMessages(['category' => 'Choose what the ticket is about.']);
        }

        $case = DB::transaction(function () use ($user, $data, $files): SupportCase {
            $priority = ($data['priority'] ?? 'normal') === 'high' ? 'high' : 'normal';
            $case = SupportCase::query()->create([
                'user_id' => $user->id,
                'order_id' => $data['order_id'] ?? null,
                'subject' => $data['subject'],
                'category' => $data['category'],
                'message' => $data['message'],
                'priority' => $priority,
                'status' => 'open',
                'due_at' => now()->addHours((int) config("support.response_hours.{$priority}", 24)),
                'last_activity_at' => now(),
            ]);
            app(CaseAttachmentService::class)->store($files, $case, $user);

            return $case;
        });

        $this->tellAgents($case, "New ticket {$case->reference}", $case->subject.' — '.self::CATEGORIES[$case->category]);

        return $case;
    }

    /**
     * @param  iterable<UploadedFile>  $files
     */
    public function reply(SupportCase $case, User $author, string $body, bool $internal = false, iterable $files = []): SupportCaseReply
    {
        $agent = self::isAgent($author);
        $owner = $case->user_id === $author->id;
        abort_unless($agent || $owner, 403);

        if ($internal && ! $agent) {
            abort(403);
        }

        if (! $agent && $case->status === 'closed') {
            throw ValidationException::withMessages(['body' => 'This ticket is closed. Open a new ticket to continue.']);
        }

        $reply = DB::transaction(function () use ($case, $author, $body, $internal, $files, $agent): SupportCaseReply {
            $reply = SupportCaseReply::query()->create([
                'support_case_id' => $case->id, 'user_id' => $author->id, 'body' => $body, 'is_internal' => $internal,
            ]);
            app(CaseAttachmentService::class)->store($files, $reply, $author);

            $changes = ['last_activity_at' => now()];

            if (! $internal) {
                if ($agent) {
                    // Staff have answered: the clock stops, and an untouched ticket is now in progress.
                    $changes += ['due_at' => null, 'first_response_at' => $case->first_response_at ?? now()];

                    if ($case->status === 'open') {
                        $changes['status'] = 'investigating';
                    }
                } else {
                    // The customer wrote: the clock starts again, and a resolved or waiting ticket reopens.
                    $priority = $case->priority === 'high' ? 'high' : 'normal';
                    $changes['due_at'] = now()->addHours((int) config("support.response_hours.{$priority}", 24));

                    if (in_array($case->status, ['resolved', 'awaiting_customer'], true)) {
                        $changes['status'] = 'open';
                        $changes['resolved_at'] = null;
                    }
                }
            }

            $case->forceFill($changes)->save();

            return $reply;
        });

        if (! $internal) {
            if ($agent) {
                $case->user->notify(new AppNotice('support', "Reply on ticket {$case->reference}", mb_substr($body, 0, 200), $this->ownerUrl($case)));
            } else {
                $this->tellAgents($case, "Customer replied on {$case->reference}", mb_substr($body, 0, 200));
            }
        }

        return $reply;
    }

    /** Changes status and/or owner. Anything unchanged is left alone and not announced. */
    public function update(SupportCase $case, User $staff, string $status, ?int $assignTo, ?string $note): void
    {
        abort_unless(self::isAgent($staff), 403);

        if (! array_key_exists($status, self::STATUSES)) {
            throw ValidationException::withMessages(['status' => 'Choose a status.']);
        }

        $assignee = null;

        if ($assignTo !== null) {
            $assignee = User::query()->find($assignTo);

            if (! $assignee instanceof User || ! self::isAgent($assignee)) {
                throw ValidationException::withMessages(['assigned_to' => 'A ticket can only be assigned to a support agent.']);
            }
        }

        $before = ['status' => $case->status, 'assigned_to' => $case->assigned_to];
        $statusChanged = $case->status !== $status;
        $ownerChanged = $assignee !== null && $case->assigned_to !== $assignee->id;

        if (! $statusChanged && ! $ownerChanged) {
            return;
        }

        $changes = ['status' => $status, 'last_activity_at' => now()];

        if ($ownerChanged) {
            $changes['assigned_to'] = $assignee->id;
        }

        if ($statusChanged) {
            $changes['resolved_at'] = $status === 'resolved' ? now() : ($status === 'closed' ? ($case->resolved_at ?? now()) : null);
            $changes['closed_at'] = $status === 'closed' ? now() : null;

            // A finished ticket or one waiting for the customer is not waiting for staff.
            if (in_array($status, ['resolved', 'closed', 'awaiting_customer'], true)) {
                $changes['due_at'] = null;
            }
        }

        $case->update($changes);
        AdminAction::record($staff, 'support_case_updated', $case->user, ['before' => $before, 'after' => ['status' => $case->status, 'assigned_to' => $case->assigned_to]], $case, $note);

        if ($statusChanged && $status !== 'open') {
            $case->user->notify(new AppNotice('support', "Ticket {$case->reference}: ".strtolower(self::STATUSES[$status]), match ($status) {
                'resolved' => 'We marked your ticket as resolved. If it is not, reply and it will reopen.',
                'closed' => 'Your ticket is closed. Open a new ticket if you need more help.',
                'awaiting_customer' => 'We need an answer from you to continue.',
                default => 'Someone is looking at your ticket.',
            }, $this->ownerUrl($case)));
        }

        if ($ownerChanged && $assignee->id !== $staff->id) {
            $assignee->notify(new AppNotice('support', "Ticket {$case->reference} assigned to you", $case->subject, '/admin/support?section=support&record='.$case->id));
        }
    }

    public function ownerUrl(SupportCase $case): string
    {
        return '/support/'.$case->id;
    }

    /** Tells the ticket's agent, or every support agent while it has none. */
    private function tellAgents(SupportCase $case, string $title, string $message): void
    {
        $agents = $case->assigned_to !== null
            ? User::query()->whereKey($case->assigned_to)->get()
            : User::query()->where('role', UserRole::Support)->whereNull('closed_at')->whereNull('suspended_at')->get();

        if ($agents->isEmpty()) {
            $agents = User::query()->where('role', UserRole::Superadmin)->whereNull('closed_at')->whereNull('suspended_at')->get();
        }

        foreach ($agents as $agent) {
            if ($agent->id !== $case->user_id) {
                $agent->notify(new AppNotice('support', $title, $message, '/admin/support?section=support&record='.$case->id));
            }
        }
    }
}
