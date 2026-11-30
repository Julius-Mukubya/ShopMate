<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class RoleUsersSeeder extends Seeder
{
    public function run(): void
    {
        // Demo accounts use a published password, so never create them live.
        if (app()->isProduction()) {
            $this->command?->warn('Role accounts are not seeded in production.');

            return;
        }

        $accounts = [
            ['name' => 'ShopMate Superadmin', 'email' => 'superadmin@shopmate.ug', 'role' => UserRole::Superadmin],
            ['name' => 'Operations Admin', 'email' => 'operations@shopmate.ug', 'role' => UserRole::Operations],
            ['name' => 'Support Admin', 'email' => 'support@shopmate.ug', 'role' => UserRole::Support],
            ['name' => 'Finance Admin', 'email' => 'finance@shopmate.ug', 'role' => UserRole::Finance],
            ['name' => 'ShopMate Verified Supplier', 'email' => 'supplier@shopmate.ug', 'role' => UserRole::Seller],
            ['name' => 'ShopMate Broker', 'email' => 'broker@shopmate.ug', 'role' => UserRole::Broker],
            ['name' => 'ShopMate Customer', 'email' => 'customer@shopmate.ug', 'role' => UserRole::Customer],
        ];

        foreach ($accounts as $account) {
            User::query()->firstOrCreate(
                ['email' => $account['email']],
                [
                    'name' => $account['name'],
                    'password' => Hash::make('password'),
                    'role' => $account['role'],
                    'email_verified_at' => now(),
                ],
            );
        }
    }
}
