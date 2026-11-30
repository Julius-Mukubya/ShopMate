<?php

namespace App\Http\Controllers;

use Illuminate\Validation\ValidationException;

class PayoutController extends Controller
{
    /**
     * Payout requests are paused: there is no ledger that can prove an
     * available balance, and no approved rule for when earnings are released.
     */
    public function store(): never
    {
        throw ValidationException::withMessages([
            'amount' => 'Payouts are paused while we set up verified earnings balances.',
        ]);
    }
}
