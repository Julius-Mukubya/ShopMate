<?php

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\ConversationMessage;
use App\Models\Order;
use App\Models\User;
use App\Services\MessagingService;
use App\Support\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/** Conversations between customers, suppliers and brokers. */
class MessagesController extends Controller
{
    public function index(Request $request, ?Conversation $conversation = null): Response
    {
        $user = $this->user($request);

        if ($conversation !== null) {
            Gate::forUser($user)->authorize('view', $conversation);
            app(MessagingService::class)->markRead($conversation, $user);
        }

        $list = $user->belongsToMany(Conversation::class, 'conversation_participants')
            ->withPivot('last_read_at')
            ->with(['participants:id,name'])
            ->orderByDesc('last_message_at')
            ->limit(100)
            ->get();

        // The last visible message of each conversation, in one query, for the preview under the name.
        $last = ConversationMessage::query()
            ->whereIn('id', ConversationMessage::query()->selectRaw('max(id)')->whereIn('conversation_id', $list->pluck('id'))->whereNull('hidden_at')->groupBy('conversation_id'))
            ->get(['id', 'conversation_id', 'sender_id', 'body'])
            ->keyBy('conversation_id');

        return Inertia::render('messages/index', [
            'workspace' => Workspace::of($request),
            'conversations' => $list->map(function (Conversation $c) use ($user, $last): array {
                $readAt = $c->getRelationValue('pivot')?->getAttribute('last_read_at');
                $other = $c->participants->firstWhere('id', '!=', $user->id);

                return [
                    'id' => $c->id,
                    'with' => $other->name ?? 'Conversation',
                    'subject' => $c->subject,
                    'lastAt' => $c->last_message_at?->toIso8601String(),
                    'preview' => ($m = $last->get($c->id)) === null ? null : ($m->sender_id === $user->id ? 'You: ' : '').Str::limit(preg_replace('/\s+/', ' ', (string) $m->body) ?? '', 80),
                    'unread' => $c->last_message_at !== null && ($readAt === null || $c->last_message_at->gt($readAt)),
                ];
            })->values(),
            'open' => $conversation === null ? null : [
                'id' => $conversation->id,
                'subject' => $conversation->subject,
                'canSend' => Gate::forUser($user)->allows('send', $conversation),
                'messages' => $conversation->messages()->with('sender:id,name')->whereNull('hidden_at')->orderBy('id')->limit(500)->get()
                    ->map(fn (ConversationMessage $m): array => [
                        'id' => $m->id,
                        'mine' => $m->sender_id === $user->id,
                        'by' => $m->sender->name ?? 'Former user',
                        'body' => $m->body,
                        'at' => $m->created_at?->toIso8601String(),
                    ])->values(),
            ],
        ]);
    }

    public function send(Request $request, Conversation $conversation, MessagingService $messages): RedirectResponse
    {
        $user = $this->user($request);
        Gate::forUser($user)->authorize('send', $conversation);
        $validated = $request->validate(['body' => ['required', 'string', 'min:1', 'max:5000']]);

        $messages->send($conversation, $user, $validated['body']);

        return back();
    }

    /** Starts (or reopens) a conversation with a shop owner. */
    public function start(Request $request, MessagingService $messages): RedirectResponse
    {
        $user = $this->user($request);
        $validated = $request->validate([
            'recipient_id' => ['required', 'integer', 'exists:users,id'],
            'body' => ['required', 'string', 'min:1', 'max:5000'],
            'subject' => ['nullable', 'string', 'max:150'],
        ]);
        $recipient = User::query()->whereKey((int) $validated['recipient_id'])->firstOrFail();
        abort_if($recipient->isClosed() || $recipient->isSuspended(), 422, 'This account can’t receive messages.');

        // Anyone may write to a shop; otherwise only to someone they have
        // an order with. Staff are reached through support tickets.
        $related = Order::query()->where(fn ($q) => $q
            ->where(fn ($p) => $p->where('buyer_id', $user->id)->whereIn('seller_id', [$recipient->id])->orWhere('broker_id', $recipient->id))
            ->orWhere(fn ($p) => $p->where('buyer_id', $recipient->id)->where(fn ($r) => $r->where('seller_id', $user->id)->orWhere('broker_id', $user->id))))
            ->exists();
        abort_unless($recipient->canSell() || $recipient->canBroker() || $related, 403);

        $conversation = $messages->between($user, $recipient, $validated['subject'] ?? null);
        $messages->send($conversation, $user, $validated['body']);

        return to_route('messages.show', $conversation);
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
