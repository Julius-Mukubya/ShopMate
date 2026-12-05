<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\SellerProfile;
use App\Models\User;
use App\Services\ProductImageService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class StoreSettingsController extends Controller
{
    /** Contact details and the delivery and returns wording. Only what is sent is changed. */
    public function update(Request $request): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        $validated = $request->validate([
            'phone' => ['sometimes', 'nullable', 'string', 'max:20', 'regex:/^[0-9+\-\s()]{7,20}$/'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'district' => ['sometimes', 'nullable', 'string', 'max:100'],
            'town' => ['sometimes', 'nullable', 'string', 'max:100'],
            'delivery_policy' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'returns_policy' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        $profile = SellerProfile::query()->firstOrCreate(['user_id' => $seller->id], ['business_name' => $seller->name]);
        $profile->update($validated);

        return back()->with('success', 'Shop details saved.');
    }

    /** Upload or replace the shop's logo, shown on shop cards and pages. */
    public function logo(Request $request, ProductImageService $images): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        $request->validate([
            'logo' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.(int) config('catalog.images.max_kilobytes', 5120)],
        ]);

        $profile = SellerProfile::query()->firstOrCreate(['user_id' => $seller->id], ['business_name' => $seller->name]);
        $old = $profile->logo_path;
        $profile->update(['logo_path' => $images->storeLogo($request->file('logo'), $seller->id)]);

        if ($old !== null) {
            Storage::disk((string) config('catalog.images.disk', 'public'))->delete($old);
        }

        return back()->with('success', 'Logo updated.');
    }
}
