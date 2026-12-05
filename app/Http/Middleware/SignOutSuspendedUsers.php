<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * A suspended account is signed out on its next request, however it signed
 * in (password, Google or phone code), and sent back to the sign-in page.
 */
class SignOutSuspendedUsers
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user instanceof User && $user->isClosed()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            $message = 'This account is closed.';

            abort_if($request->expectsJson(), Response::HTTP_FORBIDDEN, $message);

            return redirect()->route('login')->with('status', $message);
        }

        if ($user instanceof User && $user->isSuspended()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            $message = 'This account is suspended. Contact support@shopmate.ug if you think this is a mistake.';

            abort_if($request->expectsJson(), Response::HTTP_FORBIDDEN, $message);

            return redirect()->route('login')->with('status', $message);
        }

        return $next($request);
    }
}
