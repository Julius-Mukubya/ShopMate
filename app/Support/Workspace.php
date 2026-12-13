<?php

namespace App\Support;

use App\Models\SourcingRequest;
use App\Models\User;
use Illuminate\Http\Request;

/**
 * Which part of the site a page belongs to. A supplier or broker is a business user in the Supplier or Broker Centre and
 * an ordinary shopper everywhere else, so the page decides by its route, never by the account's role alone.
 */
class Workspace
{
    public const CUSTOMER = 'customer';

    public const SELLER = 'seller';

    public const BROKER = 'broker';

    public const ADMIN = 'admin';

    /** The workspace a route belongs to, set where the route is declared with `->defaults('workspace', ...)`. */
    public static function of(Request $request): string
    {
        $named = $request->route()?->defaults['workspace'] ?? null;

        return in_array($named, [self::SELLER, self::BROKER], true) ? $named : self::CUSTOMER;
    }

    /**
     * The workspace the page being shown belongs to. Business pages decide it by their address; the account settings are
     * shared pages, so they keep the workspace the person came from (remembered in the session) and fall back to the
     * ordinary account when that is no longer allowed.
     */
    public static function current(Request $request, ?User $user): string
    {
        $named = match (true) {
            $request->is('seller', 'seller/*') => self::SELLER,
            $request->is('broker', 'broker/*') => self::BROKER,
            $request->is('admin', 'admin/*') => self::ADMIN,
            default => self::of($request),
        };

        // The password and passkey confirmation steps belong to whichever page asked for them.
        if ($request->is('settings', 'settings/*', 'user/confirm-password', 'two-factor-challenge', 'passkeys/*')) {
            $named = (string) $request->session()->get('workspace_area', self::CUSTOMER);
        } elseif ($request->isMethod('GET')) {
            $request->session()->put('workspace_area', $named);
        }

        $allowed = $user !== null && (($named === self::SELLER && $user->canSell()) || ($named === self::BROKER && $user->canBroker()) || ($named === self::ADMIN && $user->isStaff()));

        return $allowed ? $named : self::CUSTOMER;
    }

    /**
     * Where a stored notification should open for this person. A notice written for the shop-front address of a request,
     * a conversation or the support desk opens inside the person's own centre instead, so nobody is taken out of their
     * dashboard by a notice, including those written before the centres had their own pages.
     */
    public static function localise(User $user, ?string $url): ?string
    {
        if ($url === null || $url === '') {
            return $url;
        }

        $path = parse_url($url, PHP_URL_PATH) ?: '';

        if (preg_match('#^/requests/(\d+)$#', $path, $found) === 1) {
            $buyerId = SourcingRequest::query()->whereKey((int) $found[1])->value('buyer_id');

            return self::requestUrl($user, (int) $found[1], $buyerId === $user->id);
        }

        if (preg_match('#^/messages(?:/(\d+))?$#', $path, $found) === 1) {
            $base = $user->canSell() ? '/seller/messages' : ($user->canBroker() ? '/broker/messages' : null);

            return $base === null ? $url : $base.(isset($found[1]) ? "/{$found[1]}" : '');
        }

        if ($path === '/support' && $user->isStaff()) {
            return '/admin/support';
        }

        return $url;
    }

    /** The address of a conversation for one person: a supplier reads it inside the Supplier Centre. */
    public static function messageUrl(User $user, int $conversationId): string
    {
        if ($user->canSell()) {
            return "/seller/messages/{$conversationId}";
        }

        return $user->canBroker() ? "/broker/messages/{$conversationId}" : "/messages/{$conversationId}";
    }

    /** The address of a request for one person: the public page for its customer, the business page for a trader. */
    public static function requestUrl(?User $user, int $requestId, bool $isBuyer = false): string
    {
        if ($user !== null && ! $isBuyer) {
            if ($user->canSell()) {
                return "/seller/requests/{$requestId}";
            }

            if ($user->canBroker()) {
                return "/broker/requests/{$requestId}";
            }
        }

        return "/requests/{$requestId}";
    }
}
