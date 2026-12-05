<?php

namespace App\Services;

use App\Models\AdminAction;
use App\Models\SellerProfile;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Validation\ValidationException;

/** Pausing and reopening shops. A paused shop shows and sells nothing; its history stays. */
class ShopService
{
    public function pause(SellerProfile $shop, User $actor, string $reason): void
    {
        if ($shop->isPaused()) {
            throw ValidationException::withMessages(['shop' => 'This shop is already paused.']);
        }

        $shop->update(['status' => 'paused', 'status_reason' => mb_substr($reason, 0, 500)]);
        AdminAction::record($actor, 'shop_paused', $shop->user, ['shop' => $shop->business_name], $shop, $reason);
        $shop->user->notify(new AppNotice('moderation', 'Your shop was paused', mb_substr($reason, 0, 300), '/seller/dashboard?view=settings'));
    }

    public function reopen(SellerProfile $shop, User $actor, string $reason): void
    {
        if (! $shop->isPaused()) {
            throw ValidationException::withMessages(['shop' => 'This shop is open.']);
        }

        if ($shop->user->isClosed()) {
            throw ValidationException::withMessages(['shop' => 'The owner’s account is closed, so the shop stays paused.']);
        }

        $shop->update(['status' => 'open', 'status_reason' => null]);
        AdminAction::record($actor, 'shop_reopened', $shop->user, ['shop' => $shop->business_name], $shop, $reason);
        $shop->user->notify(new AppNotice('moderation', 'Your shop is open again', 'Your products can be bought again.', '/seller/dashboard?view=settings'));
    }
}
