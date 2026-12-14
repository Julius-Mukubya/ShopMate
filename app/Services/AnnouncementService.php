<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Jobs\FanOutAnnouncement;
use App\Models\AdminAction;
use App\Models\Announcement;
use App\Models\User;
use App\Notifications\AppNotice;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

/** Writing, scheduling, publishing and retiring announcements, and telling each recipient once. */
class AnnouncementService
{
    /** Staff who may manage announcements. */
    public static function canManage(User $user): bool
    {
        return in_array($user->role, [UserRole::Superadmin, UserRole::Operations, UserRole::Support], true);
    }

    /**
     * @param  array{title: string, body: string, audiences: list<string>, starts_at?: string|null, ends_at?: string|null, link_url?: string|null, link_label?: string|null}  $input
     */
    public function save(User $actor, array $input, ?Announcement $announcement = null): Announcement
    {
        abort_unless(self::canManage($actor), 403);

        $data = Validator::make($input, [
            'title' => ['required', 'string', 'max:150'],
            'body' => ['required', 'string', 'max:5000'],
            'audiences' => ['required', 'array', 'min:1'],
            'audiences.*' => ['string', 'in:'.implode(',', array_keys(Announcement::GROUPS))],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'link_url' => ['nullable', 'string', 'max:300', 'regex:#^(/(?!/)[^\s]*|https://[^\s]+)$#'],
            'link_label' => ['nullable', 'string', 'max:60'],
        ], [
            'audiences.required' => 'Choose who it is for.',
            'ends_at.after' => 'The end must be after the start.',
            'link_url.regex' => 'The link must be a page on Aire (starting with /) or a secure https address.',
        ])->validate();

        $audiences = array_values(array_unique($data['audiences']));

        if ($announcement?->status === 'archived') {
            throw ValidationException::withMessages(['announcement' => 'Restore this announcement before changing it.']);
        }

        $fields = [
            'title' => $data['title'],
            'body' => $data['body'],
            'audience' => count($audiences) === 1 ? $audiences[0] : 'custom',
            'audiences' => $audiences,
            'starts_at' => $data['starts_at'] ?? null,
            'ends_at' => $data['ends_at'] ?? null,
            'link_url' => $data['link_url'] ?? null,
            'link_label' => ($data['link_url'] ?? null) !== null ? ($data['link_label'] ?? null) : null,
            'updated_by' => $actor->id,
        ];

        if ($announcement === null) {
            return Announcement::query()->create($fields + ['status' => 'draft', 'created_by' => $actor->id]);
        }

        $announcement->update($fields);
        AdminAction::record($actor, 'announcement_changed', null, ['status' => $announcement->status], $announcement);

        return $announcement;
    }

    /** Publishes now, or schedules for a later start. Each recipient is told once, whichever happens first. */
    public function publish(Announcement $announcement, User $actor, ?CarbonInterface $at = null): void
    {
        abort_unless(self::canManage($actor), 403);

        DB::transaction(function () use ($announcement, $actor, $at): void {
            $locked = Announcement::query()->whereKey($announcement->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->status, ['draft', 'scheduled'], true)) {
                throw ValidationException::withMessages(['announcement' => 'This announcement has already been sent.']);
            }

            $start = $at ?? $locked->starts_at;

            if ($start !== null && $start->isFuture()) {
                $locked->update(['status' => 'scheduled', 'starts_at' => $start, 'updated_by' => $actor->id]);
                AdminAction::record($actor, 'announcement_scheduled', null, ['starts_at' => $start->toIso8601String()], $locked);

                return;
            }

            $locked->update(['status' => 'published', 'published_at' => now(), 'starts_at' => $locked->starts_at ?? now(), 'updated_by' => $actor->id]);
            AdminAction::record($actor, 'announcement_published', null, ['audiences' => $locked->groups()], $locked);
            DB::afterCommit(fn () => FanOutAnnouncement::dispatch($locked->id));
        });

        $announcement->refresh();
    }

    /** Publishes every scheduled announcement whose time has come. Safe to run every minute. */
    public function releaseDue(): int
    {
        $released = 0;

        Announcement::query()->where('status', 'scheduled')->where('starts_at', '<=', now())->orderBy('id')->each(function (Announcement $announcement) use (&$released): void {
            $changed = Announcement::query()->whereKey($announcement->id)->where('status', 'scheduled')
                ->update(['status' => 'published', 'published_at' => now()]);

            if ($changed === 1) {
                $released++;
                FanOutAnnouncement::dispatch($announcement->id);
            }
        });

        return $released;
    }

    public function archive(Announcement $announcement, User $actor): void
    {
        abort_unless(self::canManage($actor), 403);

        if ($announcement->status === 'archived') {
            throw ValidationException::withMessages(['announcement' => 'This announcement is already archived.']);
        }

        $announcement->update(['status' => 'archived', 'archived_at' => now(), 'updated_by' => $actor->id]);
        AdminAction::record($actor, 'announcement_archived', null, [], $announcement);
    }

    /** Brings an archived announcement back as a draft, so nothing goes out unreviewed. */
    public function restore(Announcement $announcement, User $actor): void
    {
        abort_unless(self::canManage($actor), 403);

        if ($announcement->status !== 'archived') {
            throw ValidationException::withMessages(['announcement' => 'Only an archived announcement can be restored.']);
        }

        $wasSent = $announcement->published_at !== null;
        $announcement->update(['status' => $wasSent ? 'published' : 'draft', 'archived_at' => null, 'updated_by' => $actor->id]);
        AdminAction::record($actor, 'announcement_restored', null, [], $announcement);
    }

    /** Tells every person it is for, once. A retry or a second run tells nobody twice. */
    public function fanOut(Announcement $announcement): int
    {
        $roles = $announcement->roles();
        $users = User::query()->whereNull('closed_at')->whereNull('suspended_at');

        if ($roles !== null) {
            $users->whereIn('role', $roles);
        }

        $users->chunkById(500, function ($chunk) use ($announcement): void {
            foreach ($chunk as $user) {
                $first = DB::table('announcement_user')->insertOrIgnore([
                    'announcement_id' => $announcement->id, 'user_id' => $user->id, 'notified_at' => now(), 'created_at' => now(), 'updated_at' => now(),
                ]) === 1;

                if ($first) {
                    $user->notify(new AppNotice('announcements', $announcement->title, mb_substr($announcement->body, 0, 200), '/announcements/'.$announcement->id));
                }
            }
        });

        $count = DB::table('announcement_user')->where('announcement_id', $announcement->id)->whereNotNull('notified_at')->count();
        $announcement->update(['recipients_count' => $count]);

        return $count;
    }

    public function markViewed(User $user, Announcement $announcement): void
    {
        DB::table('announcement_user')->upsert(
            [['announcement_id' => $announcement->id, 'user_id' => $user->id, 'viewed_at' => now(), 'created_at' => now(), 'updated_at' => now()]],
            ['announcement_id', 'user_id'],
            ['viewed_at', 'updated_at'],
        );
    }

    /**
     * Live announcements for this person that they have not opened yet.
     *
     * @return Builder<Announcement>
     */
    public function unviewedFor(User $user): Builder
    {
        return Announcement::query()->visibleTo($user)->whereNotExists(
            fn ($q) => $q->select(DB::raw(1))->from('announcement_user')
                ->whereColumn('announcement_user.announcement_id', 'announcements.id')
                ->where('announcement_user.user_id', $user->id)->whereNotNull('announcement_user.viewed_at'),
        );
    }
}
