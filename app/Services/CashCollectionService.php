<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\Order;
use App\Models\User;
use App\Observers\OrderObserver;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Records that the cash for a cash on delivery order was really handed over.
 *
 * Placing the order does not make it paid. Only this step does, and only for
 * the shop that delivered it or for finance. It records who, when and how much
 * (always the full amount the customer agreed to), and the order's history and
 * the admin log both keep it. After it, the order is a paid order like any
 * other: the same ledger entries and a held settlement are created. Nothing
 * here decides how that cash reaches Aire or when a settlement is released.
 */
class CashCollectionService
{
    /** Whether this person may record the cash for this order. */
    public function mayRecord(User $actor, Order $order): bool
    {
        return $actor->id === $order->seller_id
            || in_array($actor->role, [UserRole::Superadmin, UserRole::Finance], true);
    }

    /** Why the cash can't be recorded now, or null when it can. */
    public function block(Order $order): ?string
    {
        if (! $order->isCashOnDelivery()) {
            return 'This order was not placed with cash on delivery.';
        }

        if ($order->payment_status === PaymentStatus::Successful) {
            return 'The cash for this order has already been recorded.';
        }

        // Cash is handed over when the goods are. An order that has only been shipped has not been delivered.
        if ($order->status !== OrderStatus::Delivered) {
            return 'Cash can be recorded only once the order has been delivered.';
        }

        return null;
    }

    public function record(Order $order, User $actor, ?string $note = null): Order
    {
        abort_unless($this->mayRecord($actor, $order), 403);

        return DB::transaction(function () use ($order, $actor, $note): Order {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if (($block = $this->block($locked)) !== null) {
                throw ValidationException::withMessages(['cash' => $block]);
            }

            $locked->payment_status = PaymentStatus::Successful;
            $locked->paid_at = now();
            $locked->cash_collected_at = now();
            $locked->cash_collected_by = $actor->id;

            $amount = number_format((float) $locked->gross_amount, 2, '.', '');
            OrderObserver::by($actor);
            OrderObserver::note("Cash collected: {$locked->currency} {$amount}".($note !== null && trim($note) !== '' ? '. '.trim($note) : ''));
            $locked->save();
            app(CommissionCollectionService::class)->recordDue($locked);

            // The order's history already shows the actor; staff actions are also in the admin log.
            if ($actor->isStaff()) {
                AdminAction::record($actor, 'cash_collected_recorded', $locked->buyer, ['order' => $locked->order_number, 'amount' => $amount], $locked, $note ?? 'Cash on delivery collected');
            }

            return $locked;
        });
    }
}
