<?php

namespace App\Console\Commands;

use App\Support\Database\ForeignKeys;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Read-only checks before and after the history-protection migrations:
 * orphaned rows, the delete rule of each protected key, and how many orders
 * were recorded before sale snapshots.
 */
class DataIntegrityReport extends Command
{
    protected $signature = 'shopmate:check-foreign-keys';

    protected $description = 'List orphaned rows and the delete rule of each protected key. Changes nothing.';

    /** table => [column => parent table] */
    public const PROTECTED_KEYS = [
        'orders' => ['buyer_id' => 'users', 'seller_id' => 'users', 'product_id' => 'products', 'broker_id' => 'users'],
        'stock_reservations' => ['order_id' => 'orders', 'product_id' => 'products'],
        'products' => ['seller_id' => 'users'],
        'payouts' => ['user_id' => 'users'],
        'broker_listings' => ['broker_id' => 'users', 'seller_id' => 'users', 'product_id' => 'products', 'broker_application_id' => 'broker_applications'],
        'broker_applications' => ['broker_id' => 'users', 'seller_id' => 'users'],
        'seller_profiles' => ['user_id' => 'users'],
        'supplier_applications' => ['user_id' => 'users'],
    ];

    public function handle(): int
    {
        $rows = [];
        $orphans = 0;

        foreach (self::PROTECTED_KEYS as $table => $columns) {
            foreach ($columns as $column => $parent) {
                $missing = DB::table($table)->whereNotNull($column)
                    ->whereNotExists(fn ($q) => $q->from($parent)->whereColumn("{$parent}.id", "{$table}.{$column}"))
                    ->count();
                $orphans += $missing;
                $rows[] = ["{$table}.{$column}", $parent, ForeignKeys::ruleOf($table, $column) ?? 'no key', $missing];
            }
        }

        $this->table(['Key', 'Parent', 'Delete rule', 'Orphaned rows'], $rows);

        if (Schema::hasColumn('orders', 'snapshot_version')) {
            $legacy = DB::table('orders')->where('snapshot_version', 0)->count();
            $this->components->info("Orders recorded before sale snapshots: {$legacy}. They keep their stored amounts; no sale-time rates are filled in.");
        }

        if ($orphans > 0) {
            $this->components->error("{$orphans} orphaned row(s). Review each with a person; nothing was deleted.");

            return self::FAILURE;
        }

        $this->components->info('No orphaned rows.');

        return self::SUCCESS;
    }
}
