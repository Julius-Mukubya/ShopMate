<?php

namespace App\Http\Controllers;

use App\Models\Announcement;
use App\Models\User;
use App\Services\AnnouncementService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** The announcement centre: what is live for the signed-in person's role. Other audiences are never shown or reachable. */
class AnnouncementController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $this->user($request);
        $viewed = DB::table('announcement_user')->where('user_id', $user->id)->whereNotNull('viewed_at')->pluck('announcement_id')->all();

        return Inertia::render('announcements/index', [
            'items' => Announcement::query()->visibleTo($user)
                ->latest('starts_at')->latest('id')->paginate(10)->withQueryString()
                ->through(fn (Announcement $announcement): array => $this->card($announcement, in_array($announcement->id, $viewed, true))),
        ]);
    }

    public function show(Request $request, Announcement $announcement, AnnouncementService $service): Response
    {
        $user = $this->user($request);
        // Not live for this person's role: it does not exist as far as they can tell.
        abort_unless(Announcement::query()->visibleTo($user)->whereKey($announcement->id)->exists(), 404);
        $service->markViewed($user, $announcement);

        return Inertia::render('announcements/show', [
            'announcement' => $this->card($announcement, true) + ['body' => $announcement->body],
        ]);
    }

    /** @return array<string, mixed> */
    private function card(Announcement $announcement, bool $viewed): array
    {
        return [
            'id' => $announcement->id,
            'title' => $announcement->title,
            'excerpt' => mb_substr($announcement->body, 0, 220),
            'body' => mb_strlen($announcement->body) <= 220 ? $announcement->body : null,
            'linkUrl' => $announcement->link_url,
            'linkLabel' => $announcement->link_label ?: 'Learn more',
            'startsAt' => ($announcement->starts_at ?? $announcement->published_at)?->toIso8601String(),
            'endsAt' => $announcement->ends_at?->toIso8601String(),
            'viewed' => $viewed,
        ];
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
