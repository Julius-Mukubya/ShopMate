<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Batch G. Where payouts go, which ledger entries a payout pays, and
 * refunds. Recording a refund or a payout never moves money by itself.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('payout_accounts')) {
            Schema::create('payout_accounts', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->constrained()->restrictOnDelete();
                $table->string('method', 20);
                $table->string('account_name', 150);
                $table->string('account_number', 60);
                $table->string('provider', 60)->nullable();
                $table->boolean('is_default')->default(false);
                $table->timestamp('verified_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('payout_items')) {
            Schema::create('payout_items', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('payout_id')->constrained()->restrictOnDelete();
                $table->foreignId('ledger_entry_id')->unique()->constrained()->restrictOnDelete();
                $table->decimal('amount', 12, 2);
                $table->timestamp('created_at')->useCurrent();
            });
        }

        $columns = [
            'payout_account_id' => fn (Blueprint $t) => $t->foreignId('payout_account_id')->nullable()->constrained()->restrictOnDelete(),
            'reference' => fn (Blueprint $t) => $t->string('reference', 100)->nullable(),
            'note' => fn (Blueprint $t) => $t->string('note', 1000)->nullable(),
            'paid_at' => fn (Blueprint $t) => $t->timestamp('paid_at')->nullable(),
        ];

        foreach ($columns as $name => $add) {
            if (! Schema::hasColumn('payouts', $name)) {
                Schema::table('payouts', fn (Blueprint $table) => $add($table));
            }
        }

        if (! Schema::hasTable('refunds')) {
            Schema::create('refunds', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->constrained()->restrictOnDelete();
                $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
                $table->decimal('amount', 12, 2);
                $table->string('currency', 3);
                $table->string('reason', 1000);
                $table->string('cost_bearer', 20)->nullable();
                $table->string('status', 20)->default('requested');
                $table->string('provider_reference', 100)->nullable();
                $table->string('decision_note', 1000)->nullable();
                $table->timestamp('decided_at')->nullable();
                $table->timestamp('completed_at')->nullable();
                $table->timestamps();
                $table->index('status');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('refunds');
        Schema::table('payouts', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('payout_account_id');
            $table->dropColumn(['reference', 'note', 'paid_at']);
        });
        Schema::dropIfExists('payout_items');
        Schema::dropIfExists('payout_accounts');
    }
};
