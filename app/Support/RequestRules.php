<?php

namespace App\Support;

use App\Models\PlatformSetting;

/**
 * The limits on product requests. A superadmin changes them under Platform
 * Settings; until then the values in config/marketplace.php apply.
 */
final class RequestRules
{
    /** @var array<string, array{0: int, 1: int}> setting => [lowest, highest] allowed */
    public const BOUNDS = [
        'expiry_days' => [1, 365],
        'max_renewals' => [0, 10],
        'selection_hold_hours' => [1, 720],
        'daily_limit' => [1, 100],
        'min_photos' => [1, 12],
        'max_photos' => [1, 12],
        'max_image_mb' => [1, 20],
    ];

    private static function value(string $name): int
    {
        [$low, $high] = self::BOUNDS[$name];
        $stored = PlatformSetting::getValue("request_{$name}");
        $value = is_numeric($stored) ? (int) $stored : (int) config("marketplace.requests.{$name}");

        return max($low, min($high, $value));
    }

    public static function expiryDays(): int
    {
        return self::value('expiry_days');
    }

    public static function maxRenewals(): int
    {
        return self::value('max_renewals');
    }

    public static function selectionHoldHours(): int
    {
        return self::value('selection_hold_hours');
    }

    public static function dailyLimit(): int
    {
        return self::value('daily_limit');
    }

    /** At least one photo is always required. */
    public static function minPhotos(): int
    {
        return min(self::value('min_photos'), self::maxPhotos());
    }

    public static function maxPhotos(): int
    {
        return self::value('max_photos');
    }

    public static function maxImageMb(): int
    {
        return self::value('max_image_mb');
    }

    /** @return array{minPhotos: int, maxPhotos: int, maxImageMb: int} */
    public static function forForm(): array
    {
        return ['minPhotos' => self::minPhotos(), 'maxPhotos' => self::maxPhotos(), 'maxImageMb' => self::maxImageMb()];
    }
}
