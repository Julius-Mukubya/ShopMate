<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class LocationController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $validated = $request->validate([
            'shipping_city' => ['required', 'string', 'max:100'],
            'shipping_address' => ['nullable', 'string', 'max:255'],
        ]);

        $user->update([
            'shipping_city' => $validated['shipping_city'],
            ...(isset($validated['shipping_address']) ? ['shipping_address' => $validated['shipping_address']] : []),
        ]);

        return back()->with('success', 'Delivery location updated.');
    }
}
