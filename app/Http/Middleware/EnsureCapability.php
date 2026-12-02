<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Like the role check, but for business abilities one account can combine.
 */
class EnsureCapability
{
    public function handle(Request $request, Closure $next, string $capability): Response
    {
        $user = $request->user();

        $allowed = $user instanceof User && match ($capability) {
            'sell' => $user->canSell(),
            'broker' => $user->canBroker(),
            default => false,
        };

        if (! $allowed && $user instanceof User && $capability === 'sell'
            && $request->isMethod('GET') && ! $request->expectsJson()) {
            return redirect()->route('sell')->with('seller_access_required', true);
        }

        abort_unless($allowed, Response::HTTP_FORBIDDEN);

        return $next($request);
    }
}
