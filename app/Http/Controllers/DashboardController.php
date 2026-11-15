<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return match ($user->role) {
            UserRole::Seller => to_route('seller.dashboard'),
            UserRole::Superadmin => to_route('admin.dashboard'),
            UserRole::Operations => to_route('admin.operations.dashboard'),
            UserRole::Support => to_route('admin.support.dashboard'),
            UserRole::Finance => to_route('admin.finance.dashboard'),
            UserRole::Customer => Inertia::render('dashboard', [
                'role' => $user->role->value,
            ]),
        };
    }
}
