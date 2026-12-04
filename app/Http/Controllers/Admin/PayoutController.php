<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payout;
use App\Models\User;
use App\Services\PayoutService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class PayoutController extends Controller
{
    /**
     * Approval is paused for the same reason as new requests: the amount
     * cannot be checked against a verified balance. Holding is still allowed.
     */
    public function approve(): never
    {
        throw ValidationException::withMessages([
            'payout' => 'Payout approval is paused until balances can be verified.',
        ]);
    }

    public function hold(Request $request, Payout $payout): RedirectResponse
    {
        $reviewer = $request->user();
        abort_unless($reviewer instanceof User, 403);

        app(PayoutService::class)->hold($payout, $reviewer, $request->string('reason')->toString() ?: null);

        return back()->with('success', 'Payout placed on hold.');
    }
}
