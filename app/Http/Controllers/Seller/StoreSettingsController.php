<?php

namespace App\Http\Controllers\Seller;

use App\Actions\OpenShop;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreShopRequest;
use App\Models\User;
use App\Services\ProductImageService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

class StoreSettingsController extends Controller
{
    public function update(StoreShopRequest $request, OpenShop $openShop): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);
        $details = $request->safe()->only(['business_name', 'category', 'location', 'description']);

        $shop = $seller->sellerProfile;
        if ($shop === null) {
            $openShop->handle($seller, $details);
        } else {
            Gate::authorize('update', $shop);
            $shop->update($details + ['category' => null, 'location' => null, 'description' => null]);
        }

        return back()->with('success', 'Store settings updated.');
    }

    /** Upload or replace the shop's logo, shown on shop cards and pages. */
    public function logo(Request $request, ProductImageService $images, OpenShop $openShop): RedirectResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        $request->validate([
            'logo' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.(int) config('catalog.images.max_kilobytes', 5120)],
        ]);

        $profile = $seller->sellerProfile ?? $openShop->handle($seller, ['business_name' => $seller->name]);
        $old = $profile->logo_path;
        $profile->update(['logo_path' => $images->storeLogo($request->file('logo'), $seller->id)]);

        if ($old !== null) {
            Storage::disk((string) config('catalog.images.disk', 'public'))->delete($old);
        }

        return back()->with('success', 'Logo updated.');
    }
}
