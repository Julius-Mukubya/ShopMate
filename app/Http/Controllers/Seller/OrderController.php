<?php

namespace App\Http\Controllers\Seller;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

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

        $order->status = OrderStatus::from($validated['status']);
        $order->save();

        return back()->with('success', 'Order status updated.');
    }
}
