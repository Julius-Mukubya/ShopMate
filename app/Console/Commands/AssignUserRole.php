<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Command;

class AssignUserRole extends Command
{
    protected $signature = 'shopmate:assign-role {email} {role}';

    protected $description = 'Assign an Aire role to an existing account from the command line.';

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

        // Supplier and broker are separate paths. Turning one into the other
        // is not supported yet, and an account with conflicting marks must be
        // looked at first (see shopmate:audit-roles).
        $business = [UserRole::Seller, UserRole::Broker];
        $current = $user->businessRole();

        if (in_array($role, $business, true)
            && ($user->hasConflictingBusinessRoles()
                || ($current !== null && $current !== $role)
                || ($user->role !== UserRole::Customer && ! in_array($user->role, $business, true)))) {
            $this->error(
                "{$user->email} cannot become a {$role->label()}: it is already ".
                ($current?->label() ?? $user->role->label()).' (or has conflicting roles). Role conversion is not supported yet.'
            );

            return self::FAILURE;
        }

        $user->role = $role;
        $user->save();

        $this->components->info("Assigned {$role->label()} to {$user->email}.");

        return self::SUCCESS;
    }
}
