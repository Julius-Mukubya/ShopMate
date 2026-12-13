<?php

namespace App\Enums;

/**
 * Where a product request stands. Requests made before purchasing existed may
 * still be "accepted" or "closed"; those are kept exactly as they were and are
 * read as finished: they hold nothing and can't be bought from.
 */
enum RequestStatus: string
{
    case Open = 'open';
    case OffersReceived = 'offers_received';
    case OfferSelected = 'offer_selected';
    case OrderPlaced = 'order_placed';
    case Completed = 'completed';
    case Cancelled = 'cancelled';
    case Expired = 'expired';

    /** Earlier versions: kept as recorded, never turned into a purchase or a selection. */
    case LegacyAccepted = 'accepted';
    case LegacyClosed = 'closed';

    public function label(): string
    {
        return match ($this) {
            self::Open => 'Open',
            self::OffersReceived => 'Offers received',
            self::OfferSelected => 'Offer selected',
            self::OrderPlaced => 'Order placed',
            self::Completed => 'Completed',
            self::Cancelled => 'Cancelled',
            self::Expired => 'Expired',
            self::LegacyAccepted => 'Offer accepted (earlier version)',
            self::LegacyClosed => 'Closed (earlier version)',
        };
    }

    /** Whether traders may still send, change or withdraw offers. */
    public function acceptsOffers(): bool
    {
        return in_array($this, [self::Open, self::OffersReceived], true);
    }

    /** @return list<string> */
    public static function live(): array
    {
        return [self::Open->value, self::OffersReceived->value];
    }
}
