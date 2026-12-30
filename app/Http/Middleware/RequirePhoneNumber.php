<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Every signed-in account needs a phone number. People who have none are
 * sent to add it, from any page they open, and come back to that page after.
 * Only page visits are held: forms, background requests, sign-out and the
 * add-your-number page itself pass.
 */
class RequirePhoneNumber
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User
            || $user->mobile_number !== null
            || ! $request->isMethod('GET')
            || $request->expectsJson()
            || $request->is('phone', 'logout', 'up', 'storage/*', 'build/*', 'email/*', 'two-factor-challenge', 'user/*')) {
            return $next($request);
        }

        return redirect()->guest('/phone');
    }
}
