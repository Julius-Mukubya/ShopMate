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
     * example while stock runs out) keeps the position; ending or suspending
     * through the partnership frees it.
     *
     * @return list<self>
     */
    public static function holdingPosition(): array
    {
        return [self::Active, self::Paused, self::AwaitingApproval];
    }
}
