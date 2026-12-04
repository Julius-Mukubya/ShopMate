<?php

namespace App\Http\Controllers;

use App\Actions\OpenShop;
use App\Http\Requests\StoreShopRequest;
use App\Models\SupportCase;
use App\Models\User;
use App\Support\Catalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ShopOpeningController extends Controller
{
    public function create(Request $request): Response|RedirectResponse
    {
        $user = $request->user();
        if ($user instanceof User && $user->sellerProfile !== null) {
            return to_route('seller.products.index');
        }

        if ($user instanceof User && $user->canSell()) {
            return to_route('seller.products.index');
        }

        $accessRequest = $user instanceof User
            ? SupportCase::query()->where('user_id', $user->id)
                ->where('subject', 'Seller access request')->latest('id')
                ->first(['id', 'status', 'created_at'])
            : null;

        return Inertia::render('marketplace/sell', [
            'signedIn' => $user instanceof User,
            'categories' => Catalog::categories(),
            'accessRequired' => (bool) $request->session()->get('seller_access_required', false),
            'accessRequest' => $accessRequest === null ? null : [
                'id' => $accessRequest->id,
                'status' => $accessRequest->status,
                'submittedAt' => $accessRequest->created_at?->toIso8601String(),
            ],
        ]);
    }

    public function store(StoreShopRequest $request, OpenShop $openShop): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $openShop->handle($user, $request->validated());

        return to_route('seller.products.index')
            ->with('success', 'Your shop is open.');
    }
}
