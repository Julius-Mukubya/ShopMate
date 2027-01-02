<?php

use App\Http\Middleware\EnsureCanPlaceOrders;
use App\Http\Middleware\EnsureCapability;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RequirePhoneNumber;
use App\Http\Middleware\RequireStaffTwoFactor;
use App\Http\Middleware\SeoDefaults;
use App\Http\Middleware\SignOutSuspendedUsers;
use App\Http\Middleware\ThrottleAuthForms;
use App\Http\Middleware\TrackVisit;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Session\Middleware\AuthenticateSession;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // AppServiceProvider narrows this to TRUSTED_PROXIES when that is set.
        $middleware->trustProxies(at: '*');

        // A changed or reset password signs the account out everywhere else.
        $middleware->web(append: [
            AuthenticateSession::class,
            ThrottleAuthForms::class,
            RequireStaffTwoFactor::class,
        ]);

        $middleware->alias([
            'role' => EnsureRole::class,
            'can.order' => EnsureCanPlaceOrders::class,
            'capability' => EnsureCapability::class,
        ]);

        $middleware->encryptCookies(except: ['appearance', 'sidebar_state', 'aire_vid', 'aire_sid']);

        $middleware->validateCsrfTokens(except: [
            'webhooks/flutterwave',
        ]);

        // Global, so that it also sees the redirect that the auth middleware sends to guests (priority sorting runs auth first).
        $middleware->append(SeoDefaults::class);

        $middleware->web(append: [
            SignOutSuspendedUsers::class,
            RequirePhoneNumber::class,
            TrackVisit::class,
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // An error page is not an answer worth indexing, whichever way it was reached.
        $exceptions->respond(function (Response $response) {
            if ($response->getStatusCode() >= 400) {
                $response->headers->set('X-Robots-Tag', 'noindex, nofollow');
            }

            return $response;
        });
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
