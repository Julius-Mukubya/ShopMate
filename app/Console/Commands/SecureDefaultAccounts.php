<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class SecureDefaultAccounts extends Command
{
    private const DEFAULT_PASSWORD = 'password';

    private const SEEDED_EMAILS = [
        'superadmin@shopmate.ug',
        'operations@shopmate.ug',
        'support@shopmate.ug',
        'finance@shopmate.ug',
        'supplier@shopmate.ug',
        'broker@shopmate.ug',
        'customer@shopmate.ug',
        'test@example.com',
    ];

    protected $signature = 'shopmate:secure-default-accounts {--dry-run : List affected accounts without changing them}';

    protected $description = 'Replace the default password on seeded and staff accounts. No account or data is deleted.';

    public function handle(): int
    {
        $staffRoles = [UserRole::Superadmin, UserRole::Operations, UserRole::Support, UserRole::Finance];

        $affected = User::query()
            ->whereIn('email', self::SEEDED_EMAILS)
            ->orWhere('email', 'like', 'demo.%@shopmate.ug')
            ->orWhereIn('role', $staffRoles)
            ->get()
            ->filter(fn (User $user): bool => Hash::check(self::DEFAULT_PASSWORD, $user->password));

        foreach ($affected as $user) {
            $this->line($user->email);

            if ($this->option('dry-run')) {
                continue;
            }

            $user->forceFill([
                'password' => Str::random(40),
                'remember_token' => Str::random(60),
            ])->save();

            // Sign out anyone currently using the account.
            if (Schema::hasTable('sessions')) {
                DB::table('sessions')->where('user_id', $user->id)->delete();
            }
        }

        $verb = $this->option('dry-run') ? 'would be secured' : 'secured';
        $this->components->info("{$affected->count()} account(s) with the default password {$verb}.");

        return self::SUCCESS;
    }
}
