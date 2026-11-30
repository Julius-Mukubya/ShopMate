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

        abort_unless($user instanceof User && match ($capability) {
            'sell' => $user->canSell(),
            'broker' => $user->canBroker(),
            default => false,
        }, Response::HTTP_FORBIDDEN);

        return $next($request);
    }
}
