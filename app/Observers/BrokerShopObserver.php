<?php

namespace App\Observers;

use App\Models\BrokerProfile;
use App\Models\User;

/**
 * Gives every broker a shop the moment they become one, whichever way that
 * happens (an approved application, the console, an admin workflow or a
 * seeder). A shop that already exists is never touched, so a name, address,
 * logo or cover chosen earlier is kept.
 */
class BrokerShopObserver
{
    public function saved(User $user): void
    {
        if (! $user->wasRecentlyCreated && ! $user->wasChanged(['role', 'can_broker', 'can_sell'])) {
            return;
        }

        if ($user->isBrokerAccount()) {
            BrokerProfile::forBroker($user);
        }
    }
}
