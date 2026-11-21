<?php

namespace App\Enums;

enum UserRole: string
{
    case Customer = 'customer';
    case Seller = 'seller';
    case Broker = 'broker';
    case Superadmin = 'superadmin';
    case Operations = 'operations';
    case Support = 'support';
    case Finance = 'finance';

    public function label(): string
    {
        return match ($this) {
            self::Customer => 'Customer',
            self::Seller => 'Seller',
            self::Broker => 'Broker',
            self::Superadmin => 'Superadmin',
            self::Operations => 'Operations admin',
            self::Support => 'Support admin',
            self::Finance => 'Finance admin',
        };
    }
}
