<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

class CreateAdmin extends Command
{
    protected $signature = 'shopmate:create-admin';

    protected $description = 'Create or recover a superadmin from SHOPMATE_ADMIN_EMAIL and SHOPMATE_ADMIN_PASSWORD.';

    public function handle(): int
    {
        $email = Str::lower(trim((string) config('marketplace.bootstrap_admin.email')));
        $password = (string) config('marketplace.bootstrap_admin.password');

        if ($email === '' && $password === '') {
            $this->components->info('No bootstrap admin configured.');

            return self::SUCCESS;
        }

        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false || strlen($password) < 12) {
            $this->components->error('Set a valid SHOPMATE_ADMIN_EMAIL and a SHOPMATE_ADMIN_PASSWORD of at least 12 characters.');

            return self::FAILURE;
        }

        $user = User::query()->firstOrNew(['email' => $email]);
        $user->forceFill([
            'name' => $user->name ?: 'ShopMate Superadmin',
            'password' => $password,
            'role' => UserRole::Superadmin,
            'email_verified_at' => $user->email_verified_at ?? now(),
        ])->save();

        $this->components->info("Superadmin ready: {$email}. Remove the two variables after signing in.");

        return self::SUCCESS;
    }
}
