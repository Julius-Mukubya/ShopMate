<?php

namespace App\Support;

use App\Models\PlatformSetting;

/**
 * Commercial settings that are configurable but not yet decided. Until a
 * value is set, the safe answer applies: nothing is released, paid out or
 * refunded automatically.
 */
final class MoneyPolicy
{
    /** Days after delivery before a settlement may be released, or null when not decided. */
    public static function releaseAfterDays(): ?int
    {
        $value = PlatformSetting::getValue('settlement_release_days', config('marketplace.settlement_release_days'));

        return is_numeric($value) && (int) $value >= 0 ? (int) $value : null;
    }

    /** Whether suppliers and brokers may request payouts. Off until approved. */
    public static function payoutsEnabled(): bool
    {
        return filter_var(PlatformSetting::getValue('payouts_enabled', config('marketplace.payouts_enabled', false)), FILTER_VALIDATE_BOOL);
    }

    /** The smallest payout request, or null for no minimum. */
    public static function minimumPayout(): ?float
    {
        $value = PlatformSetting::getValue('payout_minimum', config('marketplace.payout_minimum'));

        return is_numeric($value) ? (float) $value : null;
    }

    /** Who may bear a refund's cost; chosen per refund until a policy is approved. */
    public const COST_BEARERS = ['supplier', 'platform', 'broker'];
}
