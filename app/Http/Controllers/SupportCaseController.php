<?php

namespace App\Http\Controllers;

use App\Models\SupportCase;
use App\Models\User;
use App\Support\BusinessAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SupportCaseController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $validated = $request->validate([
            'order_id' => ['nullable', 'integer', 'exists:orders,id'],
            'subject' => ['required', 'string', 'max:255'],
            'message' => ['required', 'string', 'max:3000'],
            'priority' => ['nullable', Rule::in(['normal', 'high'])],
        ]);

        // Asking to be a supplier or a broker is a request for an administrator
        // to decide. An account may ask for one of them, never both.
        $reason = match ($validated['subject']) {
            // Supplier applications have their own screens now (Sell on Aire).
            BusinessAccess::SUPPLIER_REQUEST => 'Apply to sell from Sell on Aire. It keeps your answers and tells you how your application is going.',
            BusinessAccess::BROKER_REQUEST => BusinessAccess::brokerBlock($user),
            default => null,
        };

        if ($reason !== null) {
            throw ValidationException::withMessages(['subject' => $reason]);
        }

        SupportCase::query()->create([
            'user_id' => $user->id,
            'order_id' => $validated['order_id'] ?? null,
            'subject' => $validated['subject'],
            'message' => $validated['message'],
            'priority' => $validated['priority'] ?? 'normal',
            'status' => 'open',
        ]);

        return back()->with('success', 'Support case submitted.');
    }
}
