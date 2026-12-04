<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __invoke(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return match ($user->role) {
            UserRole::Seller => to_route('seller.products.index'),
            UserRole::Broker => to_route('broker.dashboard'),
            UserRole::Superadmin => to_route('admin.dashboard'),
            UserRole::Operations => to_route('admin.operations.dashboard'),
            UserRole::Support => to_route('admin.support.dashboard'),
            UserRole::Finance => to_route('admin.finance.dashboard'),
            UserRole::Customer => match (true) {
                $user->canSell() => to_route('seller.products.index'),
                $user->canBroker() => to_route('broker.dashboard'),
                default => to_route('home'),
            },
        };
    }
}
