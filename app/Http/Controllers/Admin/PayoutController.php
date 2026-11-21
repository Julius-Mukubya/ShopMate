<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payout;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class PayoutController extends Controller
{
    public function approve(Request $request, Payout $payout): RedirectResponse
    {
        $reviewer = $request->user();
        abort_unless($reviewer instanceof User, 403);

        $payout->update([
            'status' => 'approved',
            'reviewed_by' => $reviewer->id,
            'reviewed_at' => now(),
        ]);

        return back()->with('success', 'Payout approved.');
    }

    public function hold(Request $request, Payout $payout): RedirectResponse
    {
        $reviewer = $request->user();
        abort_unless($reviewer instanceof User, 403);

        $payout->update([
            'status' => 'on_hold',
            'reviewed_by' => $reviewer->id,
            'reviewed_at' => now(),
        ]);

        return back()->with('success', 'Payout placed on hold.');
    }
}
