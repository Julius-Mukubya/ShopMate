<?php

namespace App\Http\Middleware;

use App\Seo\Seo;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gives every request a fresh description of its page, and keeps private and error pages out of search whatever a
 * page says about itself. A page is only indexed when its controller describes it with Seo::page().
 */
class SeoDefaults
{
    public function handle(Request $request, Closure $next): Response
    {
        app()->instance(Seo::class, new Seo);

        $response = $next($request);

        // Pages that are not an answer (not found, no access, errors, redirects) and anything private are never indexed.
        $private = $request->is(...array_map(fn (string $path): string => ltrim($path, '/').'*', (array) config('seo.disallow')));

        if ($private || (! $response->isSuccessful() && ! $response->isRedirection())) {
            $response->headers->set('X-Robots-Tag', 'noindex, nofollow');
        }

        return $response;
    }
}
