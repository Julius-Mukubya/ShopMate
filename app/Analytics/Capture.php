<?php

namespace App\Analytics;

use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Support\Facades\DB;

/**
 * Turns authoritative business changes into analytics events. The facts (ids, who, what) come from
 * the records themselves, never from the browser. Each one is idempotent through its natural key.
 */
final class Capture
{
    private static function safely(callable $do): void
    {
        try {
            $do();
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public static function orderPlaced(Order $order): void
    {
        self::safely(function () use ($order): void {
            if (! Settings::enabled()) {
                return;
            }

            $identity = Identity::of();
            $buyer = User::query()->whereKey($order->buyer_id)->first(['id', 'role']);
            $internal = $buyer === null || ! in_array($buyer->role->value, ['customer', 'seller', 'broker'], true);
            $window = Settings::int('attribution_days');
            $visitor = $identity['visitor'] ?? null;

            $first = $last = ['source' => 'direct', 'medium' => null, 'campaign' => null];

            if ($visitor !== null) {
                $sessions = DB::table('analytics_sessions')->where('visitor_id', $visitor)
                    ->where('started_at', '>=', now()->subDays($window))->where('is_internal', false)
                    ->orderBy('started_at')->get(['source', 'medium', 'campaign']);
                $known = $sessions->where('source', '!=', 'direct');
                $pick = fn ($row) => ['source' => $row->source, 'medium' => $row->medium, 'campaign' => $row->campaign];

                if ($sessions->isNotEmpty()) {
                    $first = $pick($known->first() ?? $sessions->first());
                    $last = $pick($known->last() ?? $sessions->last());
                }
            }

            $isNew = ! DB::table('orders')->where('buyer_id', $order->buyer_id)->where('id', '<', $order->id)
                ->whereNotIn('status', ['pending_payment', 'cancelled'])->exists();

            DB::afterCommit(function () use ($order, $identity, $first, $last, $isNew): void {
                DB::table('analytics_attributions')->insertOrIgnore([
                    'order_id' => $order->id,
                    'visitor_id' => $identity['visitor'] ?? null,
                    'session_id' => $identity['session'] ?? null,
                    'first_source' => $first['source'], 'first_medium' => $first['medium'], 'first_campaign' => $first['campaign'],
                    'last_source' => $last['source'], 'last_medium' => $last['medium'], 'last_campaign' => $last['campaign'],
                    'device' => $identity['device'] ?? null,
                    'is_new_customer' => $isNew,
                    'placed_at' => $order->created_at ?? now(),
                ]);
            });

            Recorder::record('order_placed', self::orderAttrs($order, $internal), 'order_placed:'.$order->id, $order->created_at);
        });
    }

    public static function orderChanged(Order $order): void
    {
        self::safely(function () use ($order): void {
            $name = null;

            if ($order->wasChanged('status')) {
                $name = match ($order->status->value) {
                    'delivered' => 'order_delivered',
                    'cancelled' => 'order_cancelled',
                    default => null,
                };
            }

            if ($name === null && $order->wasChanged('payment_status') && $order->payment_status->value === 'successful') {
                $name = 'order_paid';
            }

            if ($name !== null) {
                Recorder::record($name, self::orderAttrs($order, false), $name.':'.$order->id);
            }
        });
    }

    /** @return array<string, mixed> */
    private static function orderAttrs(Order $order, bool $internal): array
    {
        $attr = DB::table('analytics_attributions')->where('order_id', $order->id)->first(['visitor_id', 'session_id', 'device']);

        return [
            'product_id' => $order->product_id,
            'variant_id' => $order->product_variant_id,
            'listing_id' => $order->broker_listing_id,
            'user_id' => $order->buyer_id,
            'seller_id' => $order->seller_id,
            'broker_id' => $order->broker_id,
            'visitor_id' => $attr->visitor_id ?? null,
            'session_id' => $attr->session_id ?? null,
            'device' => $attr->device ?? null,
            'meta' => ['order_id' => $order->id, 'group' => $order->payment_group_id, 'method' => $order->payment_method, 'qty' => $order->quantity],
        ];
    }

    public static function registered(User $user): void
    {
        // Public sign-up always makes a customer; staff and trader accounts are created by other routes.
        if ($user->role !== UserRole::Customer) {
            return;
        }

        self::safely(fn () => Recorder::record('registration', ['user_id' => $user->id, 'actor_role' => $user->role->value], 'registration:'.$user->id));
    }

    public static function wishlist(WishlistItem $item, bool $added): void
    {
        self::safely(fn () => Recorder::record($added ? 'wishlist_add' : 'wishlist_remove', ['product_id' => $item->product_id, 'user_id' => $item->user_id], ($added ? 'wl+' : 'wl-').$item->user_id.':'.$item->product_id.':'.now()->format('YmdHi')));
    }

    public static function cart(CartItem $item, bool $added): void
    {
        self::safely(fn () => Recorder::record($added ? 'cart_add' : 'cart_remove', ['product_id' => $item->product_id, 'listing_id' => $item->broker_listing_id, 'variant_id' => $item->product_variant_id, 'user_id' => $item->user_id], ($added ? 'c+' : 'c-').$item->id.':'.now()->format('YmdHi')));
    }

    public static function requestCreated(SourcingRequest $request): void
    {
        self::safely(fn () => Recorder::record('request_created', ['user_id' => $request->buyer_id, 'category' => $request->category], 'request:'.$request->id));
    }
}
