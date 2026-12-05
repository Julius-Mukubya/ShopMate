<?php

namespace App\Http\Controllers;

use App\Models\SellerProfile;
use App\Models\ShopFollow;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ShopFollowController extends Controller
{
    /** Follow a shop, or stop following it. */
    public function toggle(Request $request, int $sellerId): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        abort_unless(SellerProfile::query()->open()->where('user_id', $sellerId)->exists(), 404);
        abort_if($user->id === $sellerId, 422, 'You cannot follow your own shop.');

        $follow = ShopFollow::query()->where('user_id', $user->id)->where('seller_id', $sellerId);

        if ($follow->exists()) {
            $follow->delete();
        } else {
            ShopFollow::query()->create(['user_id' => $user->id, 'seller_id' => $sellerId]);
        }

        return back();
    }
}
