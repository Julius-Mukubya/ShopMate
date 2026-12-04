<?php

namespace App\Actions;

use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class OpenShop
{
    /** @param array<string, mixed> $details */
    public function handle(User $user, array $details): SellerProfile
    {
        $shop = DB::transaction(function () use ($user, $details): SellerProfile {
            $owner = User::query()->lockForUpdate()->findOrFail($user->id);
            $shop = SellerProfile::query()->firstOrCreate(
                ['user_id' => $owner->id],
                [
                    'business_name' => $details['business_name'],
                    'category' => $details['category'] ?? null,
                    'location' => $details['location'] ?? null,
                    'description' => $details['description'] ?? null,
                    'is_verified' => false,
                    'is_accepting_brokers' => false,
                    'broker_pricing_model' => null,
                    'default_commission_rate' => null,
                    'max_markup_percent' => null,
                    'min_order_value' => null,
                ],
            );

            $shop->memberships()->updateOrCreate(['user_id' => $owner->id], ['role' => 'owner']);
            // Compatibility for existing seller routes; never replace the role
            // or broker capability, and never modify identity verification.
            $owner->forceFill(['can_sell' => true])->save();

            return $shop;
        }, 3);

        $user->setRelation('sellerProfile', $shop);

        return $shop;
    }
}
