<?php

namespace App\Enums;

enum ProductStatus: string
{
    /** Imported or copied, and missing something compulsory. Never reviewed or shown until completed. */
    case Incomplete = 'incomplete';
    case PendingReview = 'pending_review';
    case Approved = 'approved';
    case Rejected = 'rejected';

    public function label(): string
    {
        return match ($this) {
            self::Incomplete => 'Incomplete',
            self::PendingReview => 'Pending review',
            self::Approved => 'Approved',
            self::Rejected => 'Rejected',
        };
    }
}
