<?php

namespace App\Http\Controllers\Seller;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\ReturnRequest;
use App\Models\User;
use App\Services\CashCollectionService;
use App\Services\CodCancellationService;
use App\Services\DeliveryService;
use App\Services\DisputeService;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    /**
     * Moves a paid order on. Dispatch and delivery are recorded on the
     * order's delivery, which keeps its own history.
     */
    /** The shop records the cash it collected when it delivered a cash on delivery order. */
    public function cashCollected(Request $request, Order $order, CashCollectionService $cash): RedirectResponse|JsonResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $order->seller_id === $seller->id, 403);

        $validated = $request->validate(['note' => ['nullable', 'string', 'max:500']]);
        $cash->record($order, $seller, $validated['note'] ?? null);

        return $request->expectsJson()
            ? response()->json(['ok' => true])
            : back()->with('success', 'Cash recorded. Thank you.');
    }

    /** The shop cancels an unpaid cash on delivery order. Its stock goes back at once, or after the parcel is back if it was dispatched. */
    public function cancel(Request $request, Order $order, CodCancellationService $cancellations): RedirectResponse|JsonResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $order->seller_id === $seller->id, 403);

        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);
        $cancelled = $cancellations->cancel($order, $seller, $validated['reason'] ?? null);

        $message = $cancelled->stock_return_status === CodCancellationService::AWAITING_RETURN
            ? 'Order cancelled. Confirm the return when the parcel is back, and its stock will be put back.'
            : 'Order cancelled and its stock put back.';

        return $request->expectsJson() ? response()->json(['ok' => true, 'message' => $message]) : back()->with('success', $message);
    }

    /** The shop confirms a cancelled, dispatched parcel is physically back, and its stock is put back (once). */
    public function returnConfirmed(Request $request, Order $order, CodCancellationService $cancellations): RedirectResponse|JsonResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $order->seller_id === $seller->id, 403);

        $validated = $request->validate(['note' => ['nullable', 'string', 'max:500']]);
        $cancellations->confirmReturn($order, $seller, $validated['note'] ?? null);

        return $request->expectsJson() ? response()->json(['ok' => true]) : back()->with('success', 'Return confirmed and stock put back.');
    }

    public function update(Request $request, Order $order, DeliveryService $deliveries): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $order->seller_id === $seller->id, 403);

        $validated = $request->validate([
            'status' => ['required', Rule::in([
                OrderStatus::Processing->value,
                OrderStatus::Shipped->value,
                OrderStatus::Delivered->value,
            ])],
            'carrier' => ['nullable', 'string', 'max:80'],
            'tracking_reference' => ['nullable', 'string', 'max:120'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $next = OrderStatus::from($validated['status']);

        if (! $order->canBeFulfilled()) {
            throw ValidationException::withMessages([
                'status' => 'This order has not been paid, so it cannot be updated.',
            ]);
        }

        $allowed = match ($order->status) {
            OrderStatus::Processing => OrderStatus::Shipped,
            OrderStatus::Shipped => OrderStatus::Delivered,
            // Only once the owner has restocked, checked just below.
            OrderStatus::NeedsAttention => OrderStatus::Processing,
            default => null,
        };

        if ($next !== $allowed) {
            throw ValidationException::withMessages([
                'status' => "An order that is {$order->status->label()} cannot be changed to {$next->label()}.",
            ]);
        }

        if ($next === OrderStatus::Processing) {
            DB::transaction(function () use ($order): void {
                $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

                if ($locked->status !== OrderStatus::NeedsAttention) {
                    throw ValidationException::withMessages(['status' => 'This order has already moved on.']);
                }

                if (! app(InventoryService::class)->commit($locked)) {
                    throw ValidationException::withMessages([
                        'status' => 'Add stock before accepting this order, or ask support to refund it.',
                    ]);
                }

                $locked->status = OrderStatus::Processing;
                $locked->save();
            });

            return back()->with('success', 'Order status updated.');
        }

        $deliveries->update($order, $seller, [
            'status' => $next === OrderStatus::Shipped ? 'dispatched' : 'delivered',
            'carrier' => $validated['carrier'] ?? null,
            'tracking_reference' => $validated['tracking_reference'] ?? null,
            'note' => $validated['note'] ?? null,
        ]);

        return back()->with('success', 'Order status updated.');
    }

    /** The supplier accepts or refuses a customer's return. */
    public function decideReturn(Request $request, ReturnRequest $return, DisputeService $disputes): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $return->order->seller_id === $seller->id, 403);

        $validated = $request->validate([
            'approve' => ['required', 'boolean'],
            'note' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $disputes->decideReturn($return, $seller, (bool) $validated['approve'], $validated['note']);

        return back()->with('success', 'Return decided.');
    }
}
