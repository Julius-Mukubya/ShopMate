<?php

namespace App\Http\Controllers;

use App\Models\Payout;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class PayoutController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:1000', 'max:9999999999.99'],
            'method' => ['required', 'string', 'max:100'],
        ]);

        Payout::query()->create([
            'user_id' => $user->id,
            'amount' => $validated['amount'],
            'method' => $validated['method'],
            'status' => 'pending',
        ]);

        return back()->with('success', 'Payout request submitted.');
    }
}
