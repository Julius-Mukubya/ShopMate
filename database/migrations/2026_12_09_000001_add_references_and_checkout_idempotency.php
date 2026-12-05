<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

/**
 * Standard references (see docs/architecture/references.md), checkout
 * idempotency, and one provider transaction per order. Additive and safe to
 * run again; existing references, ids and provider identifiers are untouched.
 */
return new class extends Migration
{
    /** table => reference column */
    private const TABLES = [
        'payment_attempts' => 'reference',
        'settlements' => 'reference',
        'deliveries' => 'reference',
        'refunds' => 'reference',
        'payouts' => 'payout_number',
        'disputes' => 'reference',
        'return_requests' => 'reference',
        'support_cases' => 'reference',
        'sourcing_requests' => 'reference',
    ];

    public function up(): void
    {
        if (! Schema::hasTable('issued_references')) {
            Schema::create('issued_references', function (Blueprint $table): void {
                $table->id();
                $table->string('reference', 40);
                $table->string('type', 30);
                $table->timestamp('created_at')->nullable();
                $table->unique('reference', 'issued_references_reference_unique');
            });
        }

        foreach (self::TABLES as $name => $column) {
            if (! Schema::hasColumn($name, $column)) {
                Schema::table($name, fn (Blueprint $table) => $table->string($column, 20)->nullable());
            }

            $index = "{$name}_{$column}_unique";

            if (! Schema::hasIndex($name, $index)) {
                Schema::table($name, fn (Blueprint $table) => $table->unique($column, $index));
            }
        }

        if (! Schema::hasColumn('orders', 'idempotency_key')) {
            Schema::table('orders', fn (Blueprint $table) => $table->string('idempotency_key', 64)->nullable());
        }

        if (! Schema::hasIndex('orders', 'orders_buyer_idempotency_unique')) {
            Schema::table('orders', fn (Blueprint $table) => $table->unique(['buyer_id', 'idempotency_key'], 'orders_buyer_idempotency_unique'));
        }

        // One provider transaction belongs to one order. If existing data
        // already breaks that, leave it for people to resolve (the backfill
        // command lists them) rather than fail the deployment.
        if (! Schema::hasIndex('orders', 'orders_flw_transaction_unique')) {
            $duplicates = DB::table('orders')->whereNotNull('flw_transaction_id')
                ->select('flw_transaction_id')->groupBy('flw_transaction_id')->havingRaw('count(*) > 1')->count();

            if ($duplicates > 0) {
                Log::warning("orders_flw_transaction_unique not added: {$duplicates} provider transaction id(s) are shared by several orders. Run shopmate:backfill-references to list them.");
            } else {
                Schema::table('orders', fn (Blueprint $table) => $table->unique('flw_transaction_id', 'orders_flw_transaction_unique'));
            }
        }
    }

    public function down(): void
    {
        // Issued references must never be discarded, so this is left in place.
    }
};
