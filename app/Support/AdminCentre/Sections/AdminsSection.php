<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\User;
use App\Services\BusinessRoleService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** The people who run the platform. */
class AdminsSection extends UsersSection
{
    /** The staff roles a superadmin can give. */
    private const ROLES = [
        UserRole::Superadmin,
        UserRole::Operations,
        UserRole::Support,
        UserRole::Finance,
    ];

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
        return 'Staff accounts and their roles. Add an administrator from an existing account; change a role under the account’s actions.';
    }

    public function creator(User $viewer): ?array
    {
        if ($viewer->role !== UserRole::Superadmin) {
            return null;
        }

        $roles = [];

        foreach (self::ROLES as $role) {
            $roles[$role->value] = $role->label();
        }

        return ['label' => 'Add administrator', 'fields' => [
            self::field('email', 'Email address of their existing account'),
            self::field('role', 'Role', 'select', self::options($roles)),
            self::field('why', 'Why (kept in the record)', 'textarea'),
        ]];
    }

    public function create(array $input, User $actor): string
    {
        abort_unless($actor->role === UserRole::Superadmin, 403);

        $email = Str::lower(trim((string) ($input['email'] ?? '')));
        $role = UserRole::tryFrom((string) ($input['role'] ?? ''));
        $reason = self::reason(['reason' => $input['why'] ?? '']);

        if ($role === null || ! in_array($role, self::ROLES, true)) {
            throw ValidationException::withMessages(['role' => 'Choose a role.']);
        }

        $person = $email === '' ? null : User::query()->whereRaw('lower(email) = ?', [$email])->first();

        if ($person === null) {
            throw ValidationException::withMessages(['email' => 'No account has this email address. The person must sign up first.']);
        }

        if ($person->is($actor)) {
            throw ValidationException::withMessages(['email' => 'This is your own account.']);
        }

        if ($person->closed_at !== null || $person->suspended_at !== null) {
            throw ValidationException::withMessages(['email' => 'This account is closed or suspended.']);
        }

        if ($person->role === $role) {
            throw ValidationException::withMessages(['email' => "This account is already {$role->label()}."]);
        }

        DB::transaction(function () use ($actor, $person, $role, $reason): void {
            app(BusinessRoleService::class)->changeStaffRole($actor, $person, $role);
            AdminAction::record($actor, 'admin_added', $person, ['role' => $role->label()], $person, $reason);
        });

        return "{$person->name} is now {$role->label()}.";
    }
}
