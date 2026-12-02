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
