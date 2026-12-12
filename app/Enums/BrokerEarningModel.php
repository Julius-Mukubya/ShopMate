<?php

namespace App\Enums;

/** How a broker earns from one product. The supplier chooses; the broker cannot change it. */
enum BrokerEarningModel: string
{
    /** The broker adds a margin on top of the supplier's price. */
    case Markup = 'markup';
    /** The broker sells at the supplier's price and keeps a share of it. */
    case Commission = 'commission';

    public function label(): string
    {
        return match ($this) {
            self::Markup => 'Markup',
            self::Commission => 'Commission',
        };
    }
}
