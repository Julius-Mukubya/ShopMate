<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * When REQUIRE_STAFF_TWO_FACTOR is on, staff accounts must have two-factor
 * sign-in or a passkey before they use the Admin Centre. Until they do, page
 * visits go to the security settings. Off by default so that turning it on is
 * a deliberate step after staff have been told.
 */
class RequireStaffTwoFactor
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! config('auth.require_staff_two_factor')
            || ! $user instanceof User
            || ! $user->isStaff()
            || ! $request->isMethod('GET')
            || $request->expectsJson()
            || $request->is('settings/*', 'user/*', 'two-factor-challenge', 'logout', 'phone', 'up', 'build/*', 'storage/*', 'auth/google/*')
            || $user->hasEnabledTwoFactorAuthentication()
            || $user->hasPasskeysEnabled()) {
            return $next($request);
        }

        return redirect()->route('security.edit')
            ->with('status', 'Staff accounts need two-factor sign-in or a passkey. Set one up to continue.');
    }
}
