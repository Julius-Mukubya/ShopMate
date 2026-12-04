<?php

namespace App\Http\Controllers;

use App\Models\SupportCase;
use App\Models\User;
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
            'accessRequest' => $accessRequest === null ? null : [
                'id' => $accessRequest->id,
                'status' => $accessRequest->status,
                'submittedAt' => $accessRequest->created_at?->toIso8601String(),
            ],
        ]);
    }
}
