<?php

namespace App\Enums;

/**
 * What an offer is made of. "existing" is a product already on Aire; "sourced" is one the trader will find
 * and is not listed. "legacy" is an offer from the first version: a price and a note, nothing purchasable.
 */
enum OfferKind: string
{
    case Existing = 'existing';
    case Sourced = 'sourced';
    case Legacy = 'legacy';

    public function label(): string
    {
        return match ($this) {
            self::Existing => 'Available on Aire',
            self::Sourced => 'Needs sourcing',
            self::Legacy => 'Quote',
        };
    }
}
