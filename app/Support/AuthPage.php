<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Models\SellerProfile;
use App\Models\User;
use Laravel\Fortify\Features;

/**
 * What the sign in / create account page needs: which ways to sign in are
 * switched on, and real shopper numbers for the side panel.
 */
class AuthPage
{
    /** The "Join N shoppers" line only shows once the numbers mean something. */
    public const MIN_SHOPPERS = 100;

    /**
     * @param  'signin'|'signup'  $mode
     * @return array<string, mixed>
     */
    public static function props(string $mode, ?string $status = null): array
    {
        $shoppers = User::query()->where('role', UserRole::Customer)->count();

        return [
            'mode' => $mode,
            'status' => $status,
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'phoneEnabled' => self::phoneEnabled(),
            'googleEnabled' => GoogleAuthController::enabled(),
            'community' => $shoppers >= self::MIN_SHOPPERS ? [
                'shoppers' => $shoppers,
                'shops' => SellerProfile::query()->open()->count(),
                // First letters only, of the newest shoppers.
                'initials' => User::query()
                    ->where('role', UserRole::Customer)
                    ->latest('id')
                    ->limit(4)
                    ->pluck('name')
                    ->map(fn (string $name): string => mb_strtoupper(mb_substr(trim($name), 0, 1)))
                    ->values()
                    ->all(),
            ] : null,
        ];
    }

    /** SMS-code sign-in: switched on, and able to send (or local). */
    public static function phoneEnabled(): bool
    {
        return (bool) config('sms.phone_sign_in')
            && (config('sms.driver') !== 'log' || app()->environment('local', 'testing'));
    }
}
