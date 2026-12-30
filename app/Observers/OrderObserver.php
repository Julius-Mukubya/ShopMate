<?php

namespace App\Observers;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Services\CouponService;
use App\Services\LedgerService;
use App\Services\RequestPurchaseService;
use App\Support\BrokerNotice;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * Every change to an order's status or payment is written to its history
 * in the same transaction as the change, whichever code made it. A
 * confirmed payment also records the ledger entries and settlement.
 */
class OrderObserver
{
    /** A note for the next event, set by the service making the change. */
    private static ?string $note = null;

    /** Who made the next change, when a service knows better than the session (it is used once). */
    private static ?User $by = null;

    public static function by(User $actor): void
    {
        self::$by = $actor;
    }

    public static function note(?string $note): void
    {
        self::$note = $note;
    }

    public function created(Order $order): void
    {
        $this->record($order, 'created', null, $order->status->value, null, $order->payment_status->value);
    }

    public function updated(Order $order): void
    {
        $status = $order->wasChanged('status');
        $payment = $order->wasChanged('payment_status');

        if (! $status && ! $payment) {
            return;
        }

        $toStatus = $order->status;
        $toPayment = $order->payment_status;

        // An order that is cancelled, or whose payment failed, gives its use of a promo code back.
        if (($status && $toStatus === OrderStatus::Cancelled) || ($payment && $toPayment === PaymentStatus::Failed)) {
            app(CouponService::class)->release($order);
        }

        $type = match (true) {
            $status && $toStatus === OrderStatus::Cancelled => 'cancelled',
            $payment && $toPayment === PaymentStatus::Successful => 'payment_confirmed',
            $payment && $toPayment === PaymentStatus::Failed => 'payment_failed',
            $toStatus === OrderStatus::NeedsAttention => 'stock_shortfall',
            default => 'status_changed',
        };

        $this->record(
            $order,
            $type,
            $status ? (string) $order->getRawOriginal('status') : null,
            $status ? $toStatus->value : null,
            $payment ? (string) $order->getRawOriginal('payment_status') : null,
            $payment ? $toPayment->value : null,
        );

        // The payment notice already says the order is confirmed and being prepared, so the status change that
        // comes with it must not tell the customer the same thing a second time.
        $buyerTold = false;

        if ($payment && $toPayment === PaymentStatus::Successful) {
            app(LedgerService::class)->recordSale($order);

            // Cash on delivery was announced when it was placed; only online payments say "paid" now.
            if (! $order->isCashOnDelivery()) {
                $this->notifySupplier($order);
                $buyerTold = $this->notifyConfirmed($order);
            }
        }

        if ($status) {
            // Leaving a dispute puts the order back where it was; the dispute's own notice says what happened,
            // so the customer is not told "delivered" a second time.
            $leavesDispute = (string) $order->getRawOriginal('status') === OrderStatus::Disputed->value;

            if (! $leavesDispute) {
                $this->notify($order, $toStatus, $buyerTold && $toStatus === OrderStatus::Processing);
            }

            // An order bought from a request's offer keeps that request in step with it.
            if ($toStatus === OrderStatus::Cancelled) {
                app(RequestPurchaseService::class)->orderCancelled($order);
            } elseif ($toStatus === OrderStatus::Delivered) {
                app(RequestPurchaseService::class)->orderDelivered($order);
            }
        }
    }

    private function record(Order $order, string $type, ?string $from, ?string $to, ?string $fromPayment, ?string $toPayment): void
    {
        // A card or mobile money payment is confirmed by the provider; cash on delivery by the person who collected it.
        $paymentEvent = in_array($type, ['payment_confirmed', 'payment_failed'], true) && ! $order->isCashOnDelivery();
        [$actorId, $actorType] = $paymentEvent ? [null, 'payment_provider'] : $this->actor($order);

        OrderEvent::query()->create([
            'order_id' => $order->id,
            'actor_id' => $actorId,
            'actor_type' => $actorType,
            'type' => $type,
            'from_status' => $from,
            'to_status' => $to,
            'from_payment_status' => $fromPayment,
            'to_payment_status' => $toPayment,
            'note' => self::$note,
        ]);

        self::$note = null;
    }

    /** @return array{0: int|null, 1: string} */
    private function actor(Order $order): array
    {
        $user = self::$by ?? Auth::user();
        self::$by = null;

        if (! $user instanceof User) {
            return [null, 'system'];
        }

        return [$user->id, match (true) {
            $user->id === $order->buyer_id => 'customer',
            $user->id === $order->seller_id => 'supplier',
            $user->id === $order->broker_id => 'broker',
            $user->isStaff() => 'staff',
            default => 'system',
        }];
    }

    /** The shop is told the moment a customer has paid, so the order can be packed. */
    private function notifySupplier(Order $order): void
    {
        $sellerId = $order->seller_id;
        $number = $order->order_number;

        DB::afterCommit(function () use ($sellerId, $number): void {
            User::query()->find($sellerId)?->notify(new AppNotice(
                'orders',
                "New paid order {$number}",
                'The customer has paid. Pack the order and mark it as shipped.',
                '/seller/dashboard?view=orders',
            ));
        });
    }

    /** The customer is told their payment went through, and who sold and who delivers. */
    private function notifyConfirmed(Order $order): bool
    {
        $buyerId = $order->buyer_id;
        $number = $order->order_number;
        $message = $order->confirmationMessage();

        if ($message === null) {
            return false;
        }

        DB::afterCommit(function () use ($buyerId, $number, $message): void {
            User::query()->find($buyerId)?->notify(new AppNotice('orders', "Order {$number} confirmed", $message, '/orders'));
        });

        return true;
    }

    private function notify(Order $order, OrderStatus $status, bool $skipBuyer = false): void
    {
        $words = [
            OrderStatus::Processing->value => 'is being prepared',
            OrderStatus::Shipped->value => 'is on its way',
            OrderStatus::Delivered->value => 'was delivered',
            OrderStatus::Cancelled->value => 'was cancelled',
        ];

        if (! isset($words[$status->value])) {
            return;
        }

        $buyerId = $order->buyer_id;
        $number = $order->order_number;
        $fulfilment = $order->fulfilmentName();

        // The broker whose listing or offer the order came from follows it too: dispatch, delivery and cancellation.
        BrokerNotice::ofOrder($order, 'orders', "Order {$number} {$words[$status->value]}", "Delivery is fulfilled by {$fulfilment}. Open your orders to see the details.");

        if ($skipBuyer) {
            return;
        }

        DB::afterCommit(function () use ($buyerId, $number, $words, $status, $fulfilment): void {
            User::query()->find($buyerId)?->notify(new AppNotice(
                'orders',
                "Order {$number} {$words[$status->value]}",
                "Delivery is fulfilled by {$fulfilment}. Open your orders to see the details.",
                '/orders',
            ));
        });
    }
}
