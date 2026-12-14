<?php

namespace App\Providers;

use App\Analytics\Capture;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Support\ServiceProvider;

/**
 * Wires Aire BI to the business records. Listeners only read and record; they never change an order,
 * a cart or a payment, and a failure inside them is reported, not thrown.
 */
class AnalyticsServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        Order::created(fn (Order $order) => Capture::orderPlaced($order));
        Order::updated(fn (Order $order) => Capture::orderChanged($order));
        User::created(fn (User $user) => Capture::registered($user));
        WishlistItem::created(fn (WishlistItem $item) => Capture::wishlist($item, true));
        WishlistItem::deleted(fn (WishlistItem $item) => Capture::wishlist($item, false));
        CartItem::created(fn (CartItem $item) => Capture::cart($item, true));
        CartItem::deleted(fn (CartItem $item) => Capture::cart($item, false));
        SourcingRequest::created(fn (SourcingRequest $request) => Capture::requestCreated($request));
    }
}
