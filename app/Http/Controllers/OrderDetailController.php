<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Location\DeliveryLocation;
use App\Models\BrokerProfile;
use App\Models\BrokerReview;
use App\Models\Dispute;
use App\Models\DisputeEvidence;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\ReturnRequest;
use App\Models\User;
use App\Services\CodCancellationService;
use App\Services\DisputeService;
use App\Services\ReviewService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * One order as its customer, supplier or broker sees it: the sale as it
 * was recorded, its history, delivery, returns and disputes.
 */
class OrderDetailController extends Controller
{
    /** The customer cancels an unpaid cash on delivery order before it is dispatched. */
    public function cancel(Request $request, Order $order, CodCancellationService $cancellations): RedirectResponse
    {
        $user = $this->user($request);
        abort_unless($user->id === $order->buyer_id, 403);

        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);
        $cancellations->cancel($order, $user, $validated['reason'] ?? null);

        return back()->with('success', 'Order cancelled. You do not need to pay anything for it.');
    }

    /**
     * Where the buyer of a delivered order can rate what they bought: the product
     * (and so its shop) and, when a broker sold it, the broker's shop. Nothing is
     * offered before delivery, and the rules stay with the review screens.
     *
     * @return array{productUrl: string|null, productRated: bool, brokerUrl: string|null, brokerName: string|null, brokerRated: bool}|null
     */
    private function rateOptions(Order $order, User $user): ?array
    {
        if ($order->status !== OrderStatus::Delivered) {
            return null;
        }

        $product = Product::query()->find($order->product_id);
        $eligible = $product !== null && app(ReviewService::class)->eligibleOrder($user, $product) !== null;
        $broker = $order->broker_id === null ? null : BrokerProfile::query()->where('user_id', $order->broker_id)->first();

        return [
            'productUrl' => $eligible ? "/product/{$product->id}#product-reviews" : null,
            'productRated' => $product !== null && ProductReview::query()->where('product_id', $product->id)->where('user_id', $user->id)->exists(),
            'brokerUrl' => $broker?->url(),
            'brokerName' => $broker?->display_name,
            'brokerRated' => $broker !== null && BrokerReview::query()->where('order_id', $order->id)->exists(),
        ];
    }

    public function show(Request $request, Order $order): Response
    {
        $user = $this->user($request);
        Gate::forUser($user)->authorize('view', $order);
        $order->load(['events.actor:id,name', 'delivery.events', 'returnRequests', 'disputes', 'refunds']);
        $isBuyer = $user->id === $order->buyer_id;
        $isSeller = $user->id === $order->seller_id;
        $dispute = $order->disputes->sortByDesc('id')->first();

        return Inertia::render('orders/show', [
            'order' => [
                'id' => $order->id,
                'number' => $order->order_number,
                'product' => $order->product_name,
                'productId' => $order->product_id,
                'variant' => $order->variant_label,
                'quantity' => $order->quantity,
                'unitPrice' => (float) $order->unit_price,
                'total' => (float) $order->payableAmount(),
                'discount' => (float) $order->discount_amount,
                'shop' => $order->shop_name,
                'trader' => $order->traderName(),
                'fulfilledBy' => $order->fulfilmentName(),
                // Only a paid, live order is described as confirmed.
                'confirmation' => $isBuyer ? $order->confirmationMessage() : null,
                'status' => $order->status->value,
                'statusLabel' => $order->status->label(),
                'paymentStatus' => $order->payment_status->value,
                'paymentMethod' => $order->payment_method,
                'placedAt' => $order->created_at?->toIso8601String(),
                // A customer may cancel an unpaid cash order until it is dispatched.
                'canCancel' => $isBuyer && app(CodCancellationService::class)->cancelBlock($order) === null && app(CodCancellationService::class)->mayCancelNow($user, $order),
                // Only the customer and the supplier see the address.
                'shipping' => $isBuyer || $isSeller ? [
                    'name' => $order->buyer_name,
                    'phone' => $order->shipping_phone,
                    'address' => $order->shipping_address,
                    'city' => $order->shipping_city,
                    // Precise coordinates and directions go only to the customer and the supplier fulfilling this order.
                    'destination' => DeliveryLocation::destination($order),
                ] : null,
                // The supplier and broker see their own share.
                'earning' => $isSeller ? (float) $order->seller_net_amount : ($user->id === $order->broker_id ? (float) $order->broker_earning_amount : null),
            ],
            'rate' => $isBuyer ? $this->rateOptions($order, $user) : null,
            'role' => $isBuyer ? 'buyer' : ($isSeller ? 'seller' : ($user->id === $order->broker_id ? 'broker' : 'staff')),
            'timeline' => $order->events->map(fn (OrderEvent $e): array => [
                'at' => $e->created_at?->toIso8601String(),
                'type' => $e->type,
                'to' => $e->to_status,
                'note' => $isBuyer && $e->actor_type === 'staff' ? null : $e->note,
            ])->values(),
            'delivery' => $order->delivery === null ? null : [
                'status' => $order->delivery->status,
                'carrier' => $order->delivery->carrier,
                'tracking' => $order->delivery->tracking_reference,
                'dispatchedAt' => $order->delivery->dispatched_at?->toIso8601String(),
                'deliveredAt' => $order->delivery->delivered_at?->toIso8601String(),
            ],
            'returns' => $order->returnRequests->map(fn (ReturnRequest $r): array => [
                'id' => $r->id, 'quantity' => $r->quantity, 'reason' => $r->reason, 'status' => $r->status,
                'note' => $r->decision_note, 'at' => $r->created_at?->toIso8601String(),
            ])->values(),
            'dispute' => $dispute === null ? null : [
                'id' => $dispute->id,
                'reason' => DisputeService::REASONS[$dispute->reason] ?? $dispute->reason,
                'description' => $dispute->description,
                'status' => $dispute->status,
                'resolution' => $dispute->resolution === null ? null : (DisputeService::RESOLUTIONS[$dispute->resolution] ?? $dispute->resolution),
                'resolutionNote' => $dispute->resolution_note,
                'evidence' => DisputeEvidence::query()->with('user:id,name')->where('dispute_id', $dispute->id)->orderBy('id')->get()
                    ->map(fn (DisputeEvidence $e): array => [
                        'by' => $e->user_id === $user->id ? 'You' : ($e->user_id === $order->buyer_id ? 'Customer' : ($e->user_id === $order->seller_id ? 'Supplier' : 'Aire support')),
                        'body' => $e->body,
                        'at' => $e->created_at?->toIso8601String(),
                    ])->values(),
            ],
            'refunds' => $order->refunds->map(fn ($r): array => ['amount' => (float) $r->amount, 'status' => $r->status])->values(),
            'can' => [
                'return' => $isBuyer && $order->status === OrderStatus::Delivered && ! $order->returnRequests->whereIn('status', ['requested', 'approved'])->isNotEmpty(),
                'dispute' => $isBuyer && $order->payment_status === PaymentStatus::Successful && ($dispute === null || in_array($dispute->status, ['resolved', 'closed'], true)),
                'addEvidence' => $dispute !== null && Gate::forUser($user)->allows('addEvidence', $dispute),
                'decideReturn' => $isSeller,
            ],
            'reasons' => DisputeService::REASONS,
        ]);
    }

    public function requestReturn(Request $request, Order $order, DisputeService $disputes): RedirectResponse
    {
        $user = $this->user($request);
        Gate::forUser($user)->authorize('complain', $order);
        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1'],
            'reason' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $disputes->requestReturn($order, $user, (int) $validated['quantity'], $validated['reason']);

        return back()->with('success', 'Return asked for. The supplier will answer.');
    }

    public function openDispute(Request $request, Order $order, DisputeService $disputes): RedirectResponse
    {
        $user = $this->user($request);
        Gate::forUser($user)->authorize('complain', $order);
        $validated = $request->validate([
            'reason' => ['required', Rule::in(array_keys(DisputeService::REASONS))],
            'description' => ['required', 'string', 'min:10', 'max:5000'],
        ]);

        $disputes->open($order, $user, $validated['reason'], $validated['description']);

        return back()->with('success', 'Dispute opened. Aire support will look into it.');
    }

    public function addEvidence(Request $request, Dispute $dispute, DisputeService $disputes): RedirectResponse
    {
        $user = $this->user($request);
        Gate::forUser($user)->authorize('addEvidence', $dispute);
        $validated = $request->validate(['body' => ['required', 'string', 'min:2', 'max:5000']]);

        $disputes->addEvidence($dispute, $user, $validated['body']);

        return back()->with('success', 'Added to the dispute.');
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
