<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Models\SellerProfile;
use App\Models\User;
use Laravel\Fortify\Features;

/**
 * What the sign in / create account page needs: which ways to sign in are
 * switched on, and real shop numbers for the photo panel.
 */
class AuthPage
{
    /** Kampala market photos (Owino and others); one is picked per visit. */
    public const PHOTOS = [
        '/images/photos/auth/owino-stall.jpg',
        '/images/photos/auth/owino-shop.jpg',
        '/images/photos/auth/craft-stall.jpg',
        '/images/photos/auth/kampala-market.jpg',
    ];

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
            'photo' => self::PHOTOS[array_rand(self::PHOTOS)],
            'shop' => self::featuredShop(),
            'community' => $shoppers >= self::MIN_SHOPPERS ? [
                'shoppers' => $shoppers,
                'shops' => SellerProfile::query()->count(),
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

    /**
     * A real verified shop with good reviews, for the floating card.
     *
     * @return array<string, mixed>|null
     */
    private static function featuredShop(): ?array
    {
        $profile = ShopDirectory::query()
            ->where('seller_profiles.is_verified', true)
            ->orderByRaw('rating_avg IS NULL')
            ->orderByDesc('rating_avg')
            ->limit(3)
            ->get()
            ->shuffle()
            ->first();

        if ($profile === null) {
            return null;
        }

        $rating = $profile->getAttribute('rating_avg');

        return [
            'id' => $profile->user_id,
            'name' => $profile->business_name,
            'location' => $profile->location,
            'logo' => $profile->logoUrl(),
            'rating' => $rating === null ? null : round((float) $rating, 1),
        ];
    }
}
