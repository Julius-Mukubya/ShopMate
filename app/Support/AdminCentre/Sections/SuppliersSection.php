<?php

namespace App\Support\AdminCentre\Sections;

/** Businesses that own products and stock. */
class SuppliersSection extends UsersSection
{
    public function __construct()
    {
        parent::__construct('suppliers');
    }

    public function viewers(): array
    {
        return ['operations', 'support', 'finance'];
    }

    public function title(): string
    {
        return 'Suppliers';
    }

    public function description(): string
    {
        return 'Businesses that own products and stock.';
    }

    public function empty(): string
    {
        return 'No suppliers yet. Suppliers join through an approved application under Verification.';
    }
}
