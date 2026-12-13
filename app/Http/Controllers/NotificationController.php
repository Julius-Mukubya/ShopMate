<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

/** The bell in the header: the latest messages for the signed-in person. */
class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return response()->json([
            'unread' => $user->unreadNotifications()->count(),
            'items' => $user->notifications()->latest()->limit(10)->get()
                ->map(fn (DatabaseNotification $notification): array => [
                    'id' => $notification->id,
                    'title' => (string) ($notification->data['title'] ?? 'Update'),
                    'message' => (string) ($notification->data['message'] ?? ''),
                    'url' => (string) (Workspace::localise($user, $notification->data['url'] ?? null) ?? '/'),
                    'read' => $notification->read_at !== null,
                    'at' => $notification->created_at?->toIso8601String(),
                ])->values()->all(),
        ]);
    }

    /** The full history for the notifications page of a centre, newest first, a page at a time. */
    public function feed(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $page = $user->notifications()->latest()->latest('id')->paginate(20, ['*'], 'page', max(1, (int) $request->query('page', 1)));

        return response()->json([
            'unread' => $user->unreadNotifications()->count(),
            'page' => $page->currentPage(),
            'hasMore' => $page->hasMorePages(),
            'items' => collect($page->items())->map(fn (DatabaseNotification $notification): array => [
                'id' => $notification->id,
                'kind' => (string) ($notification->data['kind'] ?? 'update'),
                'title' => (string) ($notification->data['title'] ?? 'Update'),
                'message' => (string) ($notification->data['message'] ?? ''),
                'url' => Workspace::localise($user, $notification->data['url'] ?? null),
                'read' => $notification->read_at !== null,
                'at' => $notification->created_at?->toIso8601String(),
            ])->values()->all(),
        ]);
    }

    /** Marks one of the signed-in person's own notifications as read. */
    public function readOne(Request $request, string $notification): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $user->notifications()->whereKey($notification)->firstOrFail()->markAsRead();

        return response()->json(['unread' => $user->unreadNotifications()->count()]);
    }

    public function read(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $user->unreadNotifications()->update(['read_at' => now()]);

        return response()->json(['unread' => 0]);
    }
}
