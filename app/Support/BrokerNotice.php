<?php

namespace App\Support;

use App\Models\Order;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Support\Facades\DB;

/**
 * Tells the broker behind an order about something that happened to it. It is sent only after the surrounding
 * transaction commits, goes to the broker alone, and is skipped when the order has no broker or the broker is the
 * person who caused it. It is a database notice like every other, so a person's notification preferences apply.
 */
class BrokerNotice
{
    /** @param  string  $section  the Broker Centre section the notice opens (orders, earnings, ...) */
    public static function ofOrder(Order $order, string $topic, string $title, string $message, string $section = 'orders', ?int $exceptUserId = null): void
    {
        $brokerId = $order->broker_id;

        if ($brokerId === null || $brokerId === $exceptUserId || $brokerId === $order->buyer_id) {
            return;
        }

        DB::afterCommit(function () use ($brokerId, $topic, $title, $message, $section): void {
            User::query()->find($brokerId)?->notify(new AppNotice($topic, $title, $message, "/broker/dashboard?section={$section}"));
        });
    }
}
