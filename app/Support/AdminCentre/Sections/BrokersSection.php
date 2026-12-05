<?php

namespace App\Support\AdminCentre\Sections;

/** Brokers: approved through broker onboarding under Verification. */
class BrokersSection extends UsersSection
{
    public function __construct()
    {
        parent::__construct('brokers');
    }

    public function viewers(): array
    {
        return ['operations', 'support', 'finance'];
    }

    public function title(): string
    {
        return 'Brokers';
    }

    public function description(): string
    {
        return 'Brokers resell approved suppliers’ products with their own markup.';
    }

    public function empty(): string
    {
        return 'No brokers yet. Brokers join through an approved broker application under Verification.';
    }
}
