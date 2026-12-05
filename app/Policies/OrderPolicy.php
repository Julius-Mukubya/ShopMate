<?php

namespace App\Policies;

use App\Models\Order;
use App\Models\User;

/** Who may see an order: its customer, supplier and broker, and staff. */
class OrderPolicy
{
    public function view(User $user, Order $order): bool
    {
        return in_array($user->id, [$order->buyer_id, $order->seller_id, $order->broker_id], true) || $user->isStaff();
    }

    /** Only the customer asks for a return or opens a dispute. */
    public function complain(User $user, Order $order): bool
    {
        return $user->id === $order->buyer_id && ! $user->isClosed();
    }
}
