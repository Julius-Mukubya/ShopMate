<?php

namespace App\Enums;

enum BrokerListingStatus: string
{
    case Active = 'active';
    case Paused = 'paused';
    case Suspended = 'suspended';

    public function label(): string
    {
        return match ($this) {
            self::Active => 'Active',
            self::Paused => 'Paused',
            self::Suspended => 'Suspended',
        };
    }
}
