<?php

namespace App\Enums;

/**
 * An offer on a request. "pending" is the active state and keeps its earlier name.
 * "accepted" and "rejected" are earlier versions' outcomes, kept as recorded.
 */
enum OfferStatus: string
{
    case Pending = 'pending';
    /** A broker's sourced offer, waiting for the supplier to confirm it. The customer does not see it yet. */
    case AwaitingSupplier = 'awaiting_supplier';
    case SupplierDeclined = 'supplier_declined';
    case Selected = 'selected';
    case Ordered = 'ordered';
    case Withdrawn = 'withdrawn';
    case Unsuccessful = 'unsuccessful';
    case Expired = 'expired';
    case LegacyAccepted = 'accepted';
    case LegacyRejected = 'rejected';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Sent',
            self::AwaitingSupplier => 'Waiting for the supplier',
            self::SupplierDeclined => 'Supplier declined',
            self::Selected => 'Selected',
            self::Ordered => 'Ordered',
            self::Withdrawn => 'Withdrawn',
            self::Unsuccessful => 'Not chosen',
            self::Expired => 'Expired',
            self::LegacyAccepted => 'Accepted (earlier version)',
            self::LegacyRejected => 'Not chosen (earlier version)',
        };
    }

    /**
     * Offers the customer can see and weigh up, or that are held by a choice.
     *
     * @return list<string>
     */
    public static function counted(): array
    {
        return [self::Pending->value, self::Selected->value, self::Ordered->value, self::LegacyAccepted->value, self::LegacyRejected->value];
    }

    /**
     * Offers a trader still holds: waiting offers, including one waiting for its supplier. They use the trader's
     * one live place on the request.
     *
     * @return list<string>
     */
    public static function live(): array
    {
        return [self::Pending->value, self::AwaitingSupplier->value];
    }
}
