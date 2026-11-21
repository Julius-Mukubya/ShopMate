<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SupportCase;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SupportCaseController extends Controller
{
    public function update(Request $request, SupportCase $supportCase): RedirectResponse
    {
        $admin = $request->user();
        abort_unless($admin instanceof User, 403);

        $validated = $request->validate([
            'status' => ['required', Rule::in(['open', 'investigating', 'resolved'])],
        ]);

        $supportCase->update([
            'status' => $validated['status'],
            'assigned_to' => $admin->id,
        ]);

        return back()->with('success', 'Support case updated.');
    }
}
