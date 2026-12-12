<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Support\Facades\DB;

/**
 * Reminds a shop, inside the app, to record the cash of cash on delivery orders it has delivered.
 *
 * Kept quiet on purpose:
 * - an order is first mentioned only after it has been delivered for a day;
 * - it is mentioned again no sooner than three days after the last time, and at most three times;
 * - a shop gets one notice per run listing its orders, never one per order;
 * - each order is claimed with a conditional update before the notice is sent, so two runs at the
 *   same moment cannot both remind about the same order.
 *
 * It only reminds. It never records cash, changes an order or touches money.
 */
class CashReminderService
{
    /**
     * Sends the reminders that are due. Returns how many orders were mentioned.
     */
    public function run(): int
    {
        $afterHours = (int) config('marketplace.cod_cash_reminder_after_hours', 24);
        $gapHours = (int) config('marketplace.cod_cash_reminder_gap_hours', 72);
        $max = (int) config('marketplace.cod_cash_reminder_max', 3);

        $due = Order::query()
            ->where('payment_method', Order::PAY_ON_DELIVERY)
            ->where('status', OrderStatus::Delivered)
            ->where('payment_status', PaymentStatus::Pending)
            ->where('cash_reminder_count', '<', $max)
            ->where(fn ($query) => $query->whereNull('cash_reminded_at')->orWhere('cash_reminded_at', '<=', now()->subHours($gapHours)))
            ->whereHas('delivery', fn ($delivery) => $delivery->where('delivered_at', '<=', now()->subHours($afterHours)))
            ->orderBy('id')
            ->get(['id', 'seller_id', 'order_number', 'cash_reminder_count']);

        /** @var array<int, list<string>> $claimed */
        $claimed = [];

        foreach ($due as $order) {
            // Claimed only if nobody else has reminded about it since it was read.
            $won = Order::query()
                ->whereKey($order->id)
                ->where('cash_reminder_count', $order->cash_reminder_count)
                ->where('payment_status', PaymentStatus::Pending)
                ->update(['cash_reminder_count' => DB::raw('cash_reminder_count + 1'), 'cash_reminded_at' => now()]);

            if ($won === 1) {
                $claimed[$order->seller_id][] = $order->order_number;
            }
        }

        $mentioned = 0;

        foreach ($claimed as $sellerId => $numbers) {
            $count = count($numbers);
            $listed = implode(', ', array_slice($numbers, 0, 5)).($count > 5 ? ' and '.($count - 5).' more' : '');

            User::query()->find($sellerId)?->notify(new AppNotice(
                'payments',
                $count === 1 ? 'Record the cash for a delivered order' : "Record the cash for {$count} delivered orders",
                "Delivered, but the cash is not recorded yet: {$listed}. Open the order and choose Record cash collected.",
                '/seller/dashboard?view=orders&filter=cash',
            ));

            $mentioned += $count;
        }

        return $mentioned;
    }
}
