<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\SupportCase;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The shopper's home: where their orders stand, and the way back to shopping. */
class AccountDashboardController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        // Suppliers, brokers and staff have their own workspaces.
        if (! $user->canPlaceOrders()) {
            return to_route('dashboard');
        }

        $orders = Order::query()->where('buyer_id', $user->id);

        return Inertia::render('account/dashboard', [
            'stats' => [
                'total' => (clone $orders)->count(),
                'needsPayment' => (clone $orders)->where('payment_status', 'pending')->count(),
                'inProgress' => (clone $orders)->whereIn('status', ['processing', 'shipped'])->count(),
                'delivered' => (clone $orders)->where('status', 'delivered')->count(),
                'openTickets' => SupportCase::query()->where('user_id', $user->id)->whereNotIn('status', ['resolved', 'closed'])->count(),
            ],
        ]);
    }
}
