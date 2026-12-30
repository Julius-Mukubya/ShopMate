<?php

namespace App\Http\Controllers;

use App\Models\CaseAttachment;
use App\Models\Order;
use App\Models\SupportCase;
use App\Models\SupportCaseReply;
use App\Models\User;
use App\Services\CaseAttachmentService;
use App\Services\SupportService;
use App\Support\BusinessAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/** The signed-in person's own tickets: raise one, follow it, answer. Staff work from the Admin Centre. */
class SupportCaseController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $this->user($request);
        $cases = SupportCase::query()->where('user_id', $user->id)->latest('last_activity_at')->latest('id')->paginate(15)->withQueryString();

        return Inertia::render('support/index', [
            'tickets' => $cases->through(fn (SupportCase $case): array => $this->row($case)),
            'categories' => collect(SupportService::CATEGORIES)->map(fn (string $label, string $id): array => ['id' => $id, 'label' => $label])->values(),
            'orders' => Order::query()->where(fn ($q) => $q->where('buyer_id', $user->id)->orWhere('seller_id', $user->id)->orWhere('broker_id', $user->id))
                ->latest('id')->limit(50)->get(['id', 'order_number'])
                ->map(fn (Order $order): array => ['id' => $order->id, 'number' => $order->order_number])->values(),
            'limits' => ['files' => CaseAttachmentService::MAX_FILES, 'megabytes' => CaseAttachmentService::MAX_KILOBYTES / 1024],
        ]);
    }

    public function show(Request $request, SupportCase $supportCase): Response
    {
        $user = $this->user($request);
        abort_unless($user->can('view', $supportCase), 404);
        $supportCase->load(['replies' => fn ($q) => $q->where('is_internal', false)->with('user:id,name,role', 'attachments'), 'attachments', 'assignee:id,name']);

        return Inertia::render('support/show', [
            'ticket' => $this->row($supportCase) + [
                'message' => $supportCase->message,
                'order' => $supportCase->order?->order_number,
                'canReply' => $user->can('reply', $supportCase),
                'attachments' => $supportCase->attachments->map(fn ($file): array => $this->file($file))->values(),
                'conversation' => $supportCase->replies->map(fn (SupportCaseReply $reply): array => [
                    'id' => $reply->id,
                    'body' => $reply->body,
                    'fromSupport' => $reply->user_id !== $supportCase->user_id,
                    'author' => $reply->user_id === $supportCase->user_id ? 'You' : 'Aire support',
                    'at' => $reply->created_at?->toIso8601String(),
                    'attachments' => $reply->attachments->map(fn ($file): array => $this->file($file))->values(),
                ])->values(),
            ],
            'limits' => ['files' => CaseAttachmentService::MAX_FILES, 'megabytes' => CaseAttachmentService::MAX_KILOBYTES / 1024],
        ]);
    }

    public function store(Request $request, SupportService $support): RedirectResponse
    {
        $user = $this->user($request);
        $validated = $request->validate([
            'order_id' => ['nullable', 'integer', 'exists:orders,id'],
            'category' => ['nullable', Rule::in(array_keys(SupportService::CATEGORIES))],
            'subject' => ['required', 'string', 'max:255'],
            'message' => ['required', 'string', 'max:3000'],
            'priority' => ['nullable', Rule::in(['normal', 'high'])],
        ] + CaseAttachmentService::rules());

        $reason = match ($validated['subject']) {
            BusinessAccess::SUPPLIER_REQUEST => 'Apply to sell from Sell on Aire. It keeps your answers and tells you how your application is going.',
            BusinessAccess::BROKER_REQUEST => BusinessAccess::brokerBlock($user),
            default => null,
        };

        if ($reason !== null) {
            throw ValidationException::withMessages(['subject' => $reason]);
        }

        // A ticket can only be about an order the person is part of.
        if (isset($validated['order_id'])) {
            $takesPart = Order::query()->whereKey($validated['order_id'])
                ->where(fn ($q) => $q->where('buyer_id', $user->id)->orWhere('seller_id', $user->id)->orWhere('broker_id', $user->id))->exists();

            if (! $takesPart) {
                throw ValidationException::withMessages(['order_id' => 'Choose one of your own orders.']);
            }
        }

        $case = $support->open($user, [
            'category' => $validated['category'] ?? (isset($validated['order_id']) ? 'orders' : 'other'),
            'subject' => $validated['subject'],
            'message' => $validated['message'],
            'order_id' => $validated['order_id'] ?? null,
            'priority' => $validated['priority'] ?? 'normal',
        ], $request->file('attachments', []));

        // The reference is what the person quotes to follow the ticket up.
        $message = "Concern sent. Your reference is {$case->reference}. Keep it to follow this up.";

        return $request->boolean('stay') ? back()->with('success', $message) : to_route('support.show', $case)->with('success', $message);
    }

    public function reply(Request $request, SupportCase $supportCase, SupportService $support): RedirectResponse
    {
        $user = $this->user($request);
        abort_unless($user->can('view', $supportCase), 404);
        abort_unless($user->can('reply', $supportCase), 403);
        $validated = $request->validate(['body' => ['required', 'string', 'max:3000']] + CaseAttachmentService::rules());

        $support->reply($supportCase, $user, $validated['body'], false, $request->file('attachments', []));

        return back()->with('success', 'Reply sent.');
    }

    /** @return array<string, mixed> */
    private function row(SupportCase $case): array
    {
        return [
            'id' => $case->id,
            'reference' => $case->reference,
            'subject' => $case->subject,
            'category' => SupportService::CATEGORIES[$case->category] ?? 'Something else',
            'status' => $case->status,
            'statusLabel' => SupportService::STATUSES[$case->status] ?? $case->status,
            'priority' => $case->priority,
            'createdAt' => $case->created_at?->toIso8601String(),
            'updatedAt' => ($case->last_activity_at ?? $case->created_at)?->toIso8601String(),
        ];
    }

    /** @return array{id: int, name: string, size: int, url: string} */
    private function file(CaseAttachment $file): array
    {
        return ['id' => $file->id, 'name' => $file->original_name, 'size' => $file->size, 'url' => '/attachments/'.$file->id];
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
