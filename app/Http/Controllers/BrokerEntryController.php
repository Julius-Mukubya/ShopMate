<?php

namespace App\Http\Controllers;

use App\Models\SupportCase;
use App\Models\User;
use App\Support\BusinessAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "Become a Broker": where a customer asks to resell approved suppliers'
 * products. An Aire administrator decides; a supplier cannot make anyone a broker.
 */
class BrokerEntryController extends Controller
{
    public function __invoke(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user instanceof User && $user->canBroker()) {
            return redirect()->route('broker.dashboard');
        }

        // A supplier has their own workspace and cannot also be a broker.
        if ($user instanceof User && $user->canSell()) {
            return redirect()->route('seller.dashboard');
        }

        $brokerRequest = $user instanceof User
            ? SupportCase::query()
                ->where('user_id', $user->id)
                ->where('subject', BusinessAccess::BROKER_REQUEST)
                ->latest('id')
                ->first(['id', 'status', 'created_at'])
            : null;

        return Inertia::render('marketplace/become-broker', [
            'signedIn' => $user instanceof User,
            'blocked' => $user instanceof User ? BusinessAccess::brokerBlock($user) : null,
            'brokerRequest' => $brokerRequest === null ? null : [
                'id' => $brokerRequest->id,
                'status' => $brokerRequest->status,
                'submittedAt' => $brokerRequest->created_at?->toIso8601String(),
            ],
        ]);
    }
}
