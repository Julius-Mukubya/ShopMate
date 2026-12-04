<?php

namespace App\Http\Controllers;

use App\Models\SupportCase;
use App\Models\User;
use App\Support\BusinessAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SellerEntryController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user instanceof User && $user->canSell()) {
            return redirect()->route('seller.dashboard');
        }

        // A broker has their own workspace, and cannot also sell their own products.
        if ($user instanceof User && $user->canBroker()) {
            return redirect()->route('broker.dashboard');
        }

        $accessRequest = $user instanceof User
            ? SupportCase::query()
                ->where('user_id', $user->id)
                ->where('subject', 'Seller access request')
                ->latest('id')
                ->first(['id', 'status', 'created_at'])
            : null;

        return Inertia::render('marketplace/sell', [
            'signedIn' => $user instanceof User,
            'accessRequired' => (bool) $request->session()->get('seller_access_required', false),
            // Why this account cannot ask to sell, if that is so.
            'blocked' => $user instanceof User ? BusinessAccess::supplierBlock($user) : null,
            'accessRequest' => $accessRequest === null ? null : [
                'id' => $accessRequest->id,
                'status' => $accessRequest->status,
                'submittedAt' => $accessRequest->created_at?->toIso8601String(),
            ],
        ]);
    }
}
