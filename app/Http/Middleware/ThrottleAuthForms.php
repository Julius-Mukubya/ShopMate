<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Symfony\Component\HttpFoundation\Response;

/**
 * Limits the account forms that Fortify ships without a limit: creating an
 * account, asking for a reset link, setting a new password and confirming the
 * password. Limits are per address and, where it is known, per account.
 */
class ThrottleAuthForms
{
    /** Route name => [attempts, minutes]. */
    private const LIMITS = [
        'register.store' => [10, 60],
        'password.email' => [5, 15],
        'password.update' => [10, 15],
        'password.confirm.store' => [6, 1],
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $name = $request->route()?->getName();

        if (! $request->isMethod('POST') || ! is_string($name) || ! isset(self::LIMITS[$name])) {
            return $next($request);
        }

        [$attempts, $minutes] = self::LIMITS[$name];
        $keys = ["auth-form:{$name}:ip:".$request->ip()];

        if ($name === 'password.email') {
            $keys[] = "auth-form:{$name}:email:".mb_strtolower((string) $request->input('email'));
        }
        if ($name === 'password.confirm.store' && $request->user() !== null) {
            $keys[] = "auth-form:{$name}:user:".$request->user()->getAuthIdentifier();
        }

        foreach ($keys as $key) {
            if (RateLimiter::tooManyAttempts($key, $attempts)) {
                throw new ThrottleRequestsException('Too many attempts. Please wait a while and try again.', null, [
                    'Retry-After' => RateLimiter::availableIn($key),
                ]);
            }
        }

        foreach ($keys as $key) {
            RateLimiter::hit($key, $minutes * 60);
        }

        return $next($request);
    }
}
