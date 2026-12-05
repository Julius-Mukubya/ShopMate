<?php

namespace App\Enums;

enum SupplierApplicationStatus: string
{
    case Draft = 'draft';
    case Submitted = 'submitted';
    case ChangesRequested = 'changes_requested';
    case Approved = 'approved';
    case Rejected = 'rejected';

    public function label(): string
    {
        return match ($this) {
            self::Draft => 'Draft',
            self::Submitted => 'Under review',
            self::ChangesRequested => 'More information needed',
            self::Approved => 'Approved',
            self::Rejected => 'Not approved',
        };
    }

    /** Still being worked on by the applicant or waiting for a decision. */
    public function isOpen(): bool
    {
        return in_array($this, [self::Draft, self::Submitted, self::ChangesRequested], true);
    }

    /** The applicant may change their answers. */
    public function isEditable(): bool
    {
        return in_array($this, [self::Draft, self::ChangesRequested], true);
    }
}
