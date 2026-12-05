<?php

namespace App\Support\AdminCentre\Sections;

use App\Console\Commands\DataIntegrityReport;
use App\Models\User;
use App\Support\AdminCentre\Section;
use App\Support\Database\ForeignKeys;
use App\Support\MoneyPolicy;
use App\Support\Retention;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Checks on the records and the configuration, read from the database.
 * Nothing here is estimated, and nothing is changed.
 *
 * @extends Section<Model>
 */
class HealthSection extends Section
{
    public function title(): string
    {
        return 'System Health';
    }

    public function description(): string
    {
        return 'Checks on the records, the protections and the policies that are still open. Nothing here changes data.';
    }

    protected function query(Request $request): ?Builder
    {
        return null;
    }

    public function columns(): array
    {
        return [self::col('area', 'Area'), self::col('label', 'Check'), self::col('value', 'Result'), self::col('status', 'State', 'status')];
    }

    protected function row(Model $record): array
    {
        return [];
    }

    /** @return list<array{area: string, label: string, value: string, status: string}> */
    public static function checks(): array
    {
        $checks = [];
        $add = function (string $area, string $label, string $value, bool $ok) use (&$checks): void {
            $checks[] = ['area' => $area, 'label' => $label, 'value' => $value, 'status' => $ok ? 'ok' : 'attention'];
        };

        $ran = DB::table('migrations')->pluck('migration')->all();
        $files = array_map(fn (string $f): string => basename($f, '.php'), glob(database_path('migrations/*.php')) ?: []);
        $pending = count(array_diff($files, $ran));
        $add('Database', 'Migrations not yet run', (string) $pending, $pending === 0);

        foreach (DataIntegrityReport::PROTECTED_KEYS as $table => $columns) {
            foreach ($columns as $column => $parent) {
                $missing = DB::table($table)->whereNotNull($column)
                    ->whereNotExists(fn ($q) => $q->from($parent)->whereColumn("{$parent}.id", "{$table}.{$column}"))->count();
                $rule = ForeignKeys::ruleOf($table, $column) ?? 'no key';
                $add('Protection', "{$table}.{$column}", $missing === 0 ? "Protected ({$rule})" : "{$missing} orphaned rows ({$rule})", $missing === 0 && $rule === 'restrict');
            }
        }

        if (Schema::hasColumn('orders', 'snapshot_version')) {
            $legacy = DB::table('orders')->where('snapshot_version', 0)->count();
            $add('Records', 'Orders recorded before sale snapshots', $legacy.' (amounts kept; sale-time rates were not stored)', true);
        }

        $failed = Schema::hasTable('failed_jobs') ? DB::table('failed_jobs')->count() : 0;
        $add('Queue', 'Failed background jobs', (string) $failed, $failed === 0);

        $add('Policy', 'Settlement release period', MoneyPolicy::releaseAfterDays() === null ? 'Not set: settlements stay held' : MoneyPolicy::releaseAfterDays().' days', true);
        $add('Policy', 'Payout requests', MoneyPolicy::payoutsEnabled() ? 'Open' : 'Paused until approved', true);

        foreach (Retention::CATEGORIES as $category => $label) {
            $months = Retention::months($category);
            $add('Retention', $label, $months === null ? 'No period set; nothing is deleted' : Retention::due($category)." past {$months} months (not deleted automatically)", true);
        }

        return $checks;
    }

    public function listing(Request $request): LengthAwarePaginator
    {
        $rows = [];

        foreach (self::checks() as $i => $check) {
            $rows[] = ['id' => (string) $i] + $check;
        }

        return self::paginateArray($rows, $request);
    }

    public function summary(User $viewer): array
    {
        $checks = self::checks();
        $attention = count(array_filter($checks, fn (array $c): bool => $c['status'] !== 'ok'));

        return [
            ['label' => 'Checks', 'value' => count($checks), 'kind' => 'count'],
            ['label' => 'Need attention', 'value' => $attention, 'kind' => 'count', 'tone' => $attention > 0 ? 'warn' : 'ok'],
        ];
    }
}
