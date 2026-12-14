<?php

namespace App\Http\Middleware;

use App\Analytics\Identity;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gives each public page request an analytics identity (browser id, session and where it came
 * from) so controllers and the collector can attach it to what they record. It stores nothing for
 * background requests, files or the admin and API areas.
 */
class TrackVisit
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($this->tracked($request)) {
            try {
                Identity::resolve($request);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return $next($request);
    }

    private function tracked(Request $request): bool
    {
        if ($request->is('admin', 'admin/*', 'api/*', 'up', 'webhooks/*', 'storage/*', 'build/*', 'a/*')) {
            return $request->is('a/*') && $request->isMethod('POST');
        }

        // A shared device location belongs to the browser that shared it.
        if ($request->is('location/device')) {
            return true;
        }

        // Pages, and the collector. Not JSON helper calls such as search suggestions.
        return $request->isMethod('GET') && ! $request->expectsJson() || $request->header('X-Inertia') !== null;
    }
}
