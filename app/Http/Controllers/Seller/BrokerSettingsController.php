<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateSellerBrokerSettingsRequest;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Http\RedirectResponse;

class BrokerSettingsController extends Controller
{
    public function update(UpdateSellerBrokerSettingsRequest $request): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        $validated = $request->validated();

        SellerProfile::query()->updateOrCreate(
            ['user_id' => $seller->id],
            [
                'business_name' => $validated['business_name'] ?: $seller->name,
                'category' => $validated['category'] ?? null,
                'location' => $validated['location'] ?? null,
                'description' => $validated['description'] ?? null,
                'is_accepting_brokers' => (bool) $validated['is_accepting_brokers'],
                'broker_pricing_model' => $validated['broker_pricing_model'],
                'default_commission_rate' => $validated['default_commission_rate'],
                'max_markup_percent' => $validated['max_markup_percent'],
                'min_order_value' => $validated['min_order_value'] ?? 0,
            ],
        );

        return to_route('seller.dashboard', ['view' => 'brokers'])
            ->with('success', 'Broker program settings updated.');
    }
}
