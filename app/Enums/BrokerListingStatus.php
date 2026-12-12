<?php

namespace App\Enums;

enum BrokerListingStatus: string
{
    case Active = 'active';
    case Paused = 'paused';
    case Suspended = 'suspended';
    /** Asked for, waiting for the supplier to approve this product. */
    case AwaitingApproval = 'awaiting_approval';
    /** The broker stopped selling it, or the supplier ended it. The position is free again. */
    case Ended = 'ended';

    public function label(): string
    {
        return match ($this) {
            self::Active => 'Active',
            self::Paused => 'Paused',
            self::Suspended => 'Suspended',
            self::AwaitingApproval => 'Waiting for approval',
            self::Ended => 'Ended',
        };
    }

    /**
     * Statuses that hold one of a product's broker positions. A pause (for
     * example while stock runs out) keeps the position; a request waiting for
     * the supplier does not, so a request can never sit on a place for good.
     * The limit is checked when a request is made and again when it is approved.
     *
     * @return list<self>
     */
    public static function holdingPosition(): array
    {
        return [self::Active, self::Paused];
    }

    /**
     * Listings still in play: holding a place, or waiting for approval.
     *
     * @return list<self>
     */
    public static function live(): array
    {
        return [self::Active, self::Paused, self::AwaitingApproval];
    }
}
