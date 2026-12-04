<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Models\User;
use App\Support\Catalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $this->user($request);
        $shop = $user->sellerProfile;
        if ($shop !== null) {
            Gate::authorize('view', $shop);
        }

        return Inertia::render('workspace/index', [
            'summary' => $shop === null ? null : [
                'products' => $user->products()->whereNull('archived_at')->count(),
                'pendingProducts' => $user->products()->whereNull('archived_at')->where('status', ProductStatus::PendingReview)->count(),
            ],
        ]);
    }

    public function shop(Request $request): Response|RedirectResponse
    {
        $shop = $this->user($request)->sellerProfile;
        if ($shop === null) {
            return to_route('sell');
        }
        Gate::authorize('update', $shop);

        return Inertia::render('workspace/shop', [
            'shop' => $shop->only(['business_name', 'category', 'location', 'description']),
            'categories' => Catalog::categories(),
        ]);
    }

    public function brokering(): Response
    {
        return Inertia::render('workspace/brokering');
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
