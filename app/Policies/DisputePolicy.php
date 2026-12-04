<?php

namespace App\Policies;

use App\Models\Dispute;
use App\Models\User;

/** A dispute is seen and added to by the customer, the supplier and staff. */
class DisputePolicy
{
    public function view(User $user, Dispute $dispute): bool
    {
        $order = $dispute->order;

        return in_array($user->id, [$order->buyer_id, $order->seller_id], true) || $user->isStaff();
    }

    public function addEvidence(User $user, Dispute $dispute): bool
    {
        return $this->view($user, $dispute) && ! in_array($dispute->status, ['resolved', 'closed'], true);
    }
}
