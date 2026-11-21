<?php

namespace App\Enums;

enum BrokerPricingModel: string
{
    case Commission = 'commission';
    case Markup = 'markup';
    case Both = 'both';

    public function label(): string
    {
        return match ($this) {
            self::Commission => 'Commission only',
            self::Markup => 'Markup only',
            self::Both => 'Commission or markup',
        };
    }

    public function allowsMarkup(): bool
    {
        return $this === self::Markup || $this === self::Both;
    }

    public function allowsCommission(): bool
    {
        return $this === self::Commission || $this === self::Both;
    }
}
