<?php

namespace App\Support;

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
        $named = $request->is('seller', 'seller/*') ? self::SELLER : ($request->is('broker', 'broker/*') ? self::BROKER : self::of($request));

        // The password and passkey confirmation steps belong to whichever page asked for them.
        if ($request->is('settings', 'settings/*', 'user/confirm-password', 'two-factor-challenge', 'passkeys/*')) {
            $named = (string) $request->session()->get('workspace_area', self::CUSTOMER);
        } elseif ($request->isMethod('GET')) {
            $request->session()->put('workspace_area', $named);
        }

        $allowed = $user !== null && (($named === self::SELLER && $user->canSell()) || ($named === self::BROKER && $user->canBroker()));

        return $allowed ? $named : self::CUSTOMER;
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
