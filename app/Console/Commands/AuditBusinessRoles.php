<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\BusinessAccess;
use Illuminate\Console\Command;

class AuditBusinessRoles extends Command
{
    protected $signature = 'shopmate:audit-roles';

    protected $description = 'List accounts whose supplier and broker roles conflict. Changes nothing.';

    public function handle(): int
    {
        $rows = [];

        User::query()->orderBy('id')->each(function (User $user) use (&$rows): void {
            foreach (BusinessAccess::conflicts($user) as $problem) {
                $rows[] = [
                    $user->id,
                    $user->email ?? $user->mobile_number ?? '(no contact)',
                    $user->role->value,
                    $user->getAttribute('can_sell') ? 'yes' : '-',
                    $user->getAttribute('can_broker') ? 'yes' : '-',
                    $problem,
                ];
            }
        });

        if ($rows === []) {
            $this->components->info('No conflicting supplier and broker roles were found.');

            return self::SUCCESS;
        }

        $this->table(['ID', 'Account', 'Role', 'can_sell', 'can_broker', 'Problem'], $rows);
        $this->components->warn(count($rows).' conflict(s). Nothing was changed. Until each is settled by hand, a conflicting account keeps its own role and loses the other one.');

        return self::SUCCESS;
    }
}
