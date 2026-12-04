<?php

namespace App\Policies;

use App\Models\SellerProfile;
use App\Models\User;

class SellerProfilePolicy
{
    public function view(User $user, SellerProfile $shop): bool
    {
        return $shop->user_id === $user->id;
    }

    public function update(User $user, SellerProfile $shop): bool
    {
        // Membership cannot transfer ownership or grant delegated management.
        return $shop->user_id === $user->id;
    }
}
