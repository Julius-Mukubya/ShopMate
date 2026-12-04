<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\User;
use App\Services\BusinessRoleService;
use App\Support\BusinessAccess;
use Illuminate\Console\Command;
use Illuminate\Validation\ValidationException;

class AssignUserRole extends Command
{
    protected $signature = 'shopmate:assign-role {email} {role}';

    protected $description = 'Assign a Aire role to an existing account from the command line.';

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

        // Every business-role change goes through the same service and rules
        // as the admin screens. A supplier is only ever made by approving a
        // supplier application; here selling can only be given back.
        $roles = app(BusinessRoleService::class);

        try {
            match ($role) {
                UserRole::Seller => $roles->restoreSelling(null, $user, 'role'),
                UserRole::Broker => $roles->grantBrokerFromConsole($user),
                UserRole::Superadmin => $this->makeSuperadmin($user),
                default => $roles->changeStaffRole(null, $user, $role),
            };
        } catch (ValidationException $exception) {
            $this->error("{$user->email} cannot become a {$role->label()}: ".collect($exception->errors())->flatten()->first());

            return self::FAILURE;
        }

        $this->components->info("Assigned {$role->label()} to {$user->email}.");

        return self::SUCCESS;
    }

    /**
     * A superadmin is never also a supplier or broker. Checked with the same
     * rule as other staff roles.
     *
     * @throws ValidationException
     */
    private function makeSuperadmin(User $user): void
    {
        if (($reason = BusinessAccess::staffRoleBlock($user, UserRole::Superadmin)) !== null) {
            throw ValidationException::withMessages(['role' => $reason]);
        }

        if ($user->role === UserRole::Superadmin) {
            return;
        }

        $from = $user->role;
        $user->role = UserRole::Superadmin;
        $user->save();

        AdminAction::record(null, 'role_changed', $user, ['from' => $from->label(), 'to' => UserRole::Superadmin->label(), 'via' => 'console']);
    }
}
