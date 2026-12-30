<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\User;
use App\Services\AccountClosureService;
use App\Services\RecordRetention;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
            // Why the account cannot be deleted, or null. Accounts with
            // orders, payouts, a shop or audit history are kept.
            'deletionBlock' => $request->user() instanceof User
                ? RecordRetention::accountDeletionBlock($request->user())
                : null,
            // When deletion is refused, the account can still be closed
            // unless this says why not.
            'closureBlock' => $request->user() instanceof User
                ? app(AccountClosureService::class)->closureBlock($request->user())
                : null,
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        // Only the name can be changed here. The email address is the sign-in identity and is changed by a superadmin.
        $request->user()->fill($request->validated());
        $request->user()->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /**
     * Delete the user's profile, only when it holds no orders, payouts, shop
     * or audit history (RecordRetention). Otherwise the form shows why.
     */
    public function destroy(ProfileDeleteRequest $request, RecordRetention $retention): RedirectResponse
    {
        $user = $request->user();

        // Refuse before signing out, so the person sees the reason.
        $retention->ensureAccountDeletable($user);

        Auth::logout();

        $retention->deleteAccount($user);

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
