<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class StoreSettingsController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        $validated = $request->validate([
            'business_name' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:100'],
            'location' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        SellerProfile::query()->updateOrCreate(
            ['user_id' => $seller->id],
            [
                'business_name' => $validated['business_name'],
                'category' => $validated['category'] ?? null,
                'location' => $validated['location'] ?? null,
                'description' => $validated['description'] ?? null,
            ],
        );

        return back()->with('success', 'Store settings updated.');
    }
}
