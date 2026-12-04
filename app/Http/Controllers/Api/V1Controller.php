<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\Product;
use App\Models\User;
use App\Models\UserAddress;
use App\Services\CategoryService;
use App\Services\LedgerService;
use App\Support\Catalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * A read-only JSON view of the same records the pages use, for the web
 * front end and future clients. Signed-in sessions only; no tokens yet.
 * Changes go through the page routes, which run the same services.
 */
class V1Controller extends Controller
{
    public function me(Request $request): JsonResponse
    {
        $user = $this->user($request);

        return response()->json(['data' => [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role->value,
            'businessRole' => $user->businessRole()?->value,
            'canSell' => $user->canSell(),
            'canBroker' => $user->canBroker(),
        ]]);
    }

    public function orders(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $page = Order::query()
            ->where(fn ($q) => $q->where('buyer_id', $user->id)->orWhere('seller_id', $user->id)->orWhere('broker_id', $user->id))
            ->latest('id')
            ->paginate(20);

        return response()->json([
            'data' => collect($page->items())->map(fn (Order $order): array => $this->orderRow($order, $user))->values(),
            'meta' => ['page' => $page->currentPage(), 'last' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function order(Request $request, Order $order): JsonResponse
    {
        $user = $this->user($request);
        Gate::forUser($user)->authorize('view', $order);
        $order->load(['events', 'delivery']);

        return response()->json(['data' => $this->orderRow($order, $user) + [
            'events' => $order->events->map(fn (OrderEvent $e): array => [
                'type' => $e->type, 'to' => $e->to_status, 'at' => $e->created_at?->toIso8601String(),
            ])->values(),
            'delivery' => $order->delivery === null ? null : [
                'status' => $order->delivery->status,
                'carrier' => $order->delivery->carrier,
                'tracking' => $order->delivery->tracking_reference,
            ],
        ]]);
    }

    public function addresses(Request $request): JsonResponse
    {
        $user = $this->user($request);

        return response()->json(['data' => $user->addresses()->orderByDesc('is_default')->get()->map(fn (UserAddress $a): array => [
            'id' => $a->id, 'label' => $a->label, 'recipientName' => $a->recipient_name, 'phone' => $a->phone,
            'address' => $a->address, 'city' => $a->city, 'district' => $a->district, 'isDefault' => $a->is_default,
        ])->values()]);
    }

    /** What a supplier or broker has earned, as the ledger records it. */
    public function earnings(Request $request, LedgerService $ledger): JsonResponse
    {
        $user = $this->user($request);
        abort_unless($user->canSell() || $user->canBroker(), 403);

        return response()->json(['data' => $ledger->balance($user)]);
    }

    public function conversations(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $list = $user->belongsToMany(Conversation::class, 'conversation_participants')
            ->with('participants:id,name')->orderByDesc('last_message_at')->limit(100)->get();

        return response()->json(['data' => $list->map(fn (Conversation $c): array => [
            'id' => $c->id,
            'subject' => $c->subject,
            'with' => $c->participants->where('id', '!=', $user->id)->pluck('name')->values(),
            'lastMessageAt' => $c->last_message_at?->toIso8601String(),
        ])->values()]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $user = $this->user($request);

        return response()->json(['data' => $user->notifications()->latest()->limit(50)->get()->map(fn ($n): array => [
            'id' => $n->id,
            'data' => $n->data,
            'read' => $n->read_at !== null,
            'at' => $n->created_at?->toIso8601String(),
        ])->values()]);
    }

    /** The live category tree, as staff manage it. Public. */
    public function categories(): JsonResponse
    {
        return response()->json(['data' => CategoryService::tree()]);
    }

    /** Products on sale. Public. */
    public function products(Request $request): JsonResponse
    {
        $query = Catalog::products()->latest('products.id');
        $term = trim((string) $request->query('q', ''));

        if ($term !== '') {
            $query->where('products.name', 'like', '%'.$term.'%');
        }

        if (is_string($request->query('category')) && $request->query('category') !== '') {
            $query->where('products.category', $request->query('category'));
        }

        $page = $query->paginate(24);

        return response()->json([
            'data' => collect($page->items())->map(fn (Product $p): array => Catalog::card($p))->values(),
            'meta' => ['page' => $page->currentPage(), 'last' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    /** @return array<string, mixed> */
    private function orderRow(Order $order, User $user): array
    {
        return [
            'id' => $order->id,
            'number' => $order->order_number,
            'product' => $order->product_name,
            'quantity' => $order->quantity,
            'total' => $order->gross_amount,
            'status' => $order->status->value,
            'paymentStatus' => $order->payment_status->value,
            'as' => $order->buyer_id === $user->id ? 'buyer' : ($order->seller_id === $user->id ? 'supplier' : 'broker'),
            'placedAt' => $order->created_at?->toIso8601String(),
        ];
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 401);

        return $user;
    }
}
