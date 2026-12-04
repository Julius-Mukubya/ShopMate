<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class WorkspaceController extends Controller
{
    public function index(Request $request): RedirectResponse
    {
        $user = $this->user($request);

        return match (true) {
            $user->canSell() => to_route('seller.products.index'),
            $user->canBroker() => to_route('broker.dashboard'),
            default => to_route('sell'),
        };
    }

    public function shop(Request $request): RedirectResponse
    {
        $shop = $this->user($request)->sellerProfile;
        if ($shop === null) {
            return to_route('sell');
        }
        Gate::authorize('update', $shop);

        return to_route('seller.dashboard', ['view' => 'settings']);
    }

    public function brokering(Request $request): RedirectResponse
    {
        return $this->user($request)->canBroker()
            ? to_route('broker.dashboard')
            : to_route('suppliers.index');
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
