<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\Delivery;
use App\Models\DeliveryEvent;
use App\Models\Order;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Observers\OrderObserver;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Cancels a cash on delivery order that has not been paid for, and puts its stock back.
 *
 * - Before dispatch the goods never left the shop, so the stock goes back at once.
 * - After dispatch the goods are with a courier or the customer, so the order is cancelled but its
 *   stock stays out ("awaiting return") until the shop, or staff, confirm the parcel is physically back.
 * - Stock goes back once. Both steps lock the order, and the inventory service only restores a
 *   sale that is still committed, so a repeat or a double click adds nothing.
 *
 * No money moves: an unpaid cash order has no ledger entries and no settlement to undo.
 */
class CodCancellationService
{
    public const AWAITING_RETURN = 'awaiting_return';

    public const RESTORED = 'restored';

    /** The stock was never taken (the order needed attention), so there is nothing to put back. */
    public const NOT_TAKEN = 'not_taken';

    public function __construct(private readonly InventoryService $inventory) {}

    /** Who may ever cancel this order: its customer, its shop, or staff. When is decided under the lock. */
    public function mayCancel(User $actor, Order $order): bool
    {
        return $actor->id === $order->buyer_id || $actor->id === $order->seller_id || $actor->isStaff();
    }

    /** Whether this person may cancel it in the state it is in now (a customer only until dispatch). */
    public function mayCancelNow(User $actor, Order $order): bool
    {
        return $this->mayCancel($actor, $order)
            && ($actor->id === $order->seller_id || $actor->isStaff() || $order->status === OrderStatus::Processing);
    }

    public function mayConfirmReturn(User $actor, Order $order): bool
    {
        return $actor->id === $order->seller_id
            || in_array($actor->role, [UserRole::Superadmin, UserRole::Operations, UserRole::Finance], true);
    }

    /** Why this order can't be cancelled now, or null when it can. */
    public function cancelBlock(Order $order): ?string
    {
        if (! $order->isCashOnDelivery()) {
            return 'Only a cash on delivery order can be cancelled here.';
        }

        if ($order->payment_status === PaymentStatus::Successful) {
            return 'The cash for this order has been recorded, so it can’t be cancelled. Ask for a return or refund instead.';
        }

        if (! in_array($order->status, [OrderStatus::Processing, OrderStatus::Shipped, OrderStatus::NeedsAttention], true)) {
            return $order->status === OrderStatus::Cancelled
                ? 'This order is already cancelled.'
                : 'An order that is '.strtolower($order->status->label()).' can’t be cancelled.';
        }

        return null;
    }

    /** Why the returned parcel can't be confirmed now, or null when it can. */
    public function returnBlock(Order $order): ?string
    {
        if ($order->status !== OrderStatus::Cancelled || $order->stock_return_status !== self::AWAITING_RETURN) {
            return $order->stock_return_status === self::RESTORED
                ? 'The stock for this order has already been put back.'
                : 'This order is not waiting for a returned parcel.';
        }

        return null;
    }

    public function cancel(Order $order, User $actor, ?string $reason = null): Order
    {
        abort_unless($this->mayCancel($actor, $order), 403);

        $reason = $reason !== null ? trim($reason) : null;

        $locked = DB::transaction(function () use ($order, $actor, $reason): Order {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if (($block = $this->cancelBlock($locked)) !== null) {
                throw ValidationException::withMessages(['cancel' => $block]);
            }

            // The customer may cancel only before dispatch; the locked row decides, not the page they saw.
            if (! $this->mayCancelNow($actor, $locked)) {
                throw ValidationException::withMessages(['cancel' => 'This order is already on its way, so only the shop can cancel it now.']);
            }

            $wasDispatched = $locked->status === OrderStatus::Shipped;
            $tookStock = $locked->status !== OrderStatus::NeedsAttention;

            if ($wasDispatched && ($actor->id === $locked->seller_id || $actor->isStaff()) && ($reason === null || mb_strlen($reason) < 5)) {
                throw ValidationException::withMessages(['reason' => 'Say why the delivery was cancelled.']);
            }

            $label = $actor->id === $locked->buyer_id ? 'the customer' : ($actor->id === $locked->seller_id ? 'the shop' : 'staff');
            OrderObserver::by($actor);
            OrderObserver::note("Cancelled by {$label}".($reason !== null && $reason !== '' ? ": {$reason}" : '.'));
            $locked->status = OrderStatus::Cancelled;

            if (! $tookStock) {
                $locked->stock_return_status = self::NOT_TAKEN;
            } elseif ($wasDispatched) {
                $locked->stock_return_status = self::AWAITING_RETURN;
            } else {
                $locked->stock_return_status = self::RESTORED;
                $locked->stock_restored_at = now();
                $locked->stock_restored_by = $actor->id;
            }

            $locked->save();

            // Nothing was shipped or it will come back: either way the delivery did not happen.
            $this->failDelivery($locked, $actor, $reason);

            if (! $wasDispatched && $tookStock) {
                $this->inventory->restore($locked, 'Cash on delivery order cancelled before dispatch');
            }

            if ($actor->isStaff()) {
                AdminAction::record($actor, 'cod_order_cancelled', $locked->buyer, ['order' => $locked->order_number], $locked, $reason ?? 'Cash on delivery order cancelled');
            }

            $this->notify($locked, $actor, $wasDispatched);

            return $locked;
        });

        return $locked;
    }

    /** The shop (or staff) confirms the parcel is physically back; only then does its stock return. */
    public function confirmReturn(Order $order, User $actor, ?string $note = null): Order
    {
        abort_unless($this->mayConfirmReturn($actor, $order), 403);

        return DB::transaction(function () use ($order, $actor, $note): Order {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if (($block = $this->returnBlock($locked)) !== null) {
                throw ValidationException::withMessages(['return' => $block]);
            }

            $this->inventory->restore($locked, 'Returned parcel confirmed for cancelled cash on delivery order'.($note !== null && trim($note) !== '' ? ': '.trim($note) : ''));

            $locked->stock_return_status = self::RESTORED;
            $locked->stock_restored_at = now();
            $locked->stock_restored_by = $actor->id;
            // The order's own status does not change, so the history is the stock movement (with the order and
            // the person) plus who and when on the order itself.
            $locked->save();

            if ($actor->isStaff()) {
                AdminAction::record($actor, 'cod_return_confirmed', $locked->buyer, ['order' => $locked->order_number], $locked, $note ?? 'Returned parcel confirmed');
            }

            return $locked;
        });
    }

    private function failDelivery(Order $order, User $actor, ?string $reason): void
    {
        $delivery = Delivery::query()->where('order_id', $order->id)->lockForUpdate()->first();

        if ($delivery === null || ! in_array($delivery->status, ['pending', 'dispatched'], true)) {
            return;
        }

        $from = $delivery->status;
        $delivery->update(['status' => 'failed']);
        DeliveryEvent::query()->create([
            'delivery_id' => $delivery->id,
            'actor_id' => $actor->id,
            'from_status' => $from,
            'to_status' => 'failed',
            'note' => $reason !== null && $reason !== '' ? $reason : 'Order cancelled',
        ]);
    }

    /** The customer is told by the order's own status notice; the shop is told here when someone else cancelled. */
    private function notify(Order $order, User $actor, bool $wasDispatched): void
    {
        $number = $order->order_number;
        $sellerId = $order->seller_id;
        $actorId = $actor->id;

        DB::afterCommit(function () use ($number, $sellerId, $actorId, $wasDispatched): void {
            if ($actorId !== $sellerId) {
                User::query()->find($sellerId)?->notify(new AppNotice(
                    'orders',
                    "Order {$number} was cancelled",
                    $wasDispatched
                        ? 'It was already dispatched. When the parcel is back with you, confirm the return so its stock is put back.'
                        : 'Its stock has been put back. No cash is due.',
                    '/seller/dashboard?view=orders',
                ));
            }
        });
    }
}
