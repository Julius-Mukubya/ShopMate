<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\User;
use App\Support\BusinessAccess;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Batch K. Copies the old can_sell and can_broker marks into the role, for
 * accounts where only one mark is set and nothing conflicts. Shows what it
 * would do unless --apply is given. Conflicting accounts are never touched.
 */
class MigrateLegacyRoles extends Command
{
    protected $signature = 'shopmate:migrate-legacy-roles {--apply : Make the changes instead of only listing them}';

    protected $description = 'Move unambiguous legacy supplier and broker marks into the account role. Lists only, unless --apply.';

    public function handle(): int
    {
        $candidates = [];
        $skipped = 0;

        User::query()->where('role', UserRole::Customer)
            ->where(fn ($q) => $q->where('can_sell', true)->orWhere('can_broker', true))
            ->orderBy('id')
            ->each(function (User $user) use (&$candidates, &$skipped): void {
                if (BusinessAccess::conflicts($user) !== [] || $user->hasConflictingBusinessRoles()) {
                    $skipped++;

                    return;
                }

                $role = $user->businessRole();

                if ($role !== null) {
                    $candidates[] = [$user, $role];
                }
            });

        $this->table(['ID', 'Name', 'From', 'To'], array_map(fn (array $c): array => [$c[0]->id, $c[0]->name, 'customer + flag', $c[1]->value], $candidates));
        $this->components->info(count($candidates).' account(s) can be moved; '.$skipped.' conflicting account(s) left for a person to settle.');

        if (! $this->option('apply')) {
            $this->components->warn('Nothing was changed. Run again with --apply to move them.');

            return self::SUCCESS;
        }

        foreach ($candidates as [$user, $role]) {
            DB::transaction(function () use ($user, $role): void {
                $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

                if ($locked->role !== UserRole::Customer || $locked->businessRole() !== $role) {
                    return;
                }

                $locked->role = $role;
                $locked->save();

                AdminAction::record(null, 'legacy_role_migrated', $locked, [
                    'via' => 'migration',
                    'from' => 'customer',
                    'to' => $role->value,
                    'can_sell' => (bool) $locked->getAttribute('can_sell'),
                    'can_broker' => (bool) $locked->getAttribute('can_broker'),
                ]);
            });
        }

        $this->components->info('Done. Each change is in the audit log and can be reversed through the admin screens.');

        return self::SUCCESS;
    }
}
