<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Command;

class AssignUserRole extends Command
{
    protected $signature = 'shopmate:assign-role {email} {role}';

    protected $description = 'Assign a ShopMate role to an existing account from the command line.';

    public function handle(): int
    {
        $role = UserRole::tryFrom($this->argument('role'));

        if ($role === null) {
            $this->error('Invalid role. Choose: '.implode(', ', array_column(UserRole::cases(), 'value')));

            return self::FAILURE;
        }

        $user = User::query()->where('email', $this->argument('email'))->first();

        if ($user === null) {
            $this->error('No account was found with that email address.');

            return self::FAILURE;
        }

        $user->role = $role;
        $user->save();

        $this->components->info("Assigned {$role->label()} to {$user->email}.");

        return self::SUCCESS;
    }
}
