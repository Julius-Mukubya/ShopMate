<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Keeps ordering to customer accounts. Visitors who are not signed in pass (their cart becomes a customer's when they
 * register). A signed-in supplier, broker or staff account is refused (403) when it tries to order, and is sent to its
 * own workspace when it opens a page itself.
 */
class EnsureCanPlaceOrders
{
    public const MESSAGE = 'Supplier, broker and staff accounts cannot place orders. Use a customer account to shop.';

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User || $user->canPlaceOrders()) {
            return $next($request);
        }

        if ($request->isMethodSafe() && ! $request->expectsJson()) {
            return redirect()->route('dashboard')->with('status', self::MESSAGE);
        }

        abort(403, self::MESSAGE);
    }
}
