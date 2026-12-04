<?php

namespace App\Support\AdminCentre\Sections;

/** The people who run the platform. */
class AdminsSection extends UsersSection
{
    public function __construct()
    {
        parent::__construct('staff');
    }

    public function viewers(): array
    {
        return [];
    }

    public function title(): string
    {
        return 'Administrators';
    }

    public function description(): string
    {
        return 'Staff accounts and their roles. Roles change under each account’s actions.';
    }
}
