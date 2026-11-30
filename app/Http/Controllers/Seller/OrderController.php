<?php

namespace App\Http\Controllers\Seller;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\User;
use App\Services\InventoryService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function update(Request $request, Order $order): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User && $order->seller_id === $seller->id, 403);

        $validated = $request->validate([
            'status' => ['required', Rule::in([
                OrderStatus::Processing->value,
                OrderStatus::Shipped->value,
                OrderStatus::Delivered->value,
            ])],
        ]);

        $next = OrderStatus::from($validated['status']);

        DB::transaction(function () use ($order, $next): void {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($locked->payment_status !== PaymentStatus::Successful) {
                throw ValidationException::withMessages([
                    'status' => 'This order has not been paid, so it cannot be updated.',
                ]);
            }

            $allowed = match ($locked->status) {
                OrderStatus::Processing => OrderStatus::Shipped,
                OrderStatus::Shipped => OrderStatus::Delivered,
                // Only once the owner has restocked, checked just below.
                OrderStatus::NeedsAttention => OrderStatus::Processing,
                default => null,
            };

            if ($next !== $allowed) {
                throw ValidationException::withMessages([
                    'status' => "An order that is {$locked->status->label()} cannot be changed to {$next->label()}.",
                ]);
            }

            if ($locked->status === OrderStatus::NeedsAttention && ! app(InventoryService::class)->commit($locked)) {
                throw ValidationException::withMessages([
                    'status' => 'Add stock before accepting this order, or ask support to refund it.',
                ]);
            }

            $locked->status = $next;
            $locked->save();
        });

        return back()->with('success', 'Order status updated.');
    }
}
