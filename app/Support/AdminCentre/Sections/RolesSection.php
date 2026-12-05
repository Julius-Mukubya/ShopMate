<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\AdminCentre\Registry;
use App\Support\AdminCentre\Section;
use App\Support\BusinessAccess;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * The roles, how many accounts hold each, and which pages each may open.
 * Roles are changed on each account under Users.
 *
 * @extends Section<User>
 */
class RolesSection extends Section
{
    public function title(): string
    {
        return 'Roles and Permissions';
    }

    public function description(): string
    {
        return 'Who can do what. The pages each role may open are read from the same rules the server enforces. Change a person’s role on their account.';
    }

    protected function query(Request $request): ?Builder
    {
        return null;
    }

    public function columns(): array
    {
        return [self::col('role', 'Role'), self::col('accounts', 'Accounts', 'count'), self::col('pages', 'Admin pages')];
    }

    protected function row(Model $record): array
    {
        return [];
    }

    public function listing(Request $request): LengthAwarePaginator
    {
        $rows = [];

        foreach (UserRole::cases() as $role) {
            $probe = new User;
            $probe->role = $role;
            $pages = in_array($role, [UserRole::Superadmin, UserRole::Operations, UserRole::Support, UserRole::Finance], true)
                ? count(Registry::visibleTo($probe)).' of '.count(Registry::ids())
                : 'None';

            $rows[] = [
                'id' => $role->value,
                'role' => $role->label(),
                'accounts' => User::query()->where('role', $role)->whereNull('closed_at')->count(),
                'pages' => $pages,
            ];
        }

        return self::paginateArray($rows, $request);
    }

    public function summary(User $viewer): array
    {
        $conflicts = 0;
        User::query()->where(fn ($q) => $q->where('can_sell', true)->orWhere('can_broker', true)->orWhereIn('role', ['seller', 'broker']))
            ->each(function (User $user) use (&$conflicts): void {
                $conflicts += count(BusinessAccess::conflicts($user)) > 0 ? 1 : 0;
            });

        return [['label' => 'Accounts with conflicting roles', 'value' => $conflicts, 'kind' => 'count', 'tone' => $conflicts > 0 ? 'warn' : 'ok']];
    }
}
