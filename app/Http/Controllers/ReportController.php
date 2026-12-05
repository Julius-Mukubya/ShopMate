<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\ModerationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Lets anyone signed in report a product, review, shop or account to staff. */
class ReportController extends Controller
{
    public function store(Request $request, ModerationService $moderation): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $validated = $request->validate([
            'subject_type' => ['required', Rule::in(array_keys(ModerationService::SUBJECTS))],
            'subject_id' => ['required', 'integer', 'min:1'],
            'reason' => ['required', Rule::in(array_keys(ModerationService::REASONS))],
            'details' => ['nullable', 'string', 'max:2000'],
        ]);

        $moderation->report($user, $validated['subject_type'], (int) $validated['subject_id'], $validated['reason'], $validated['details'] ?? null);

        return back()->with('success', 'Thank you. Our team will look at your report.');
    }
}
