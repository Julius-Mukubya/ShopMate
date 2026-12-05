<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Batch G. Payment attempts, an append-only ledger and per-order
 * settlements. Entries record what was earned; when an amount becomes
 * available is left empty until the release policy is approved.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('payment_attempts')) {
            Schema::create('payment_attempts', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->constrained()->restrictOnDelete();
                $table->string('provider', 30)->default('flutterwave');
                $table->string('tx_ref', 100);
                $table->string('provider_transaction_id', 100)->nullable()->unique();
                $table->string('status', 20);
                $table->decimal('amount', 12, 2)->nullable();
                $table->string('currency', 3)->nullable();
                $table->string('note', 500)->nullable();
                $table->timestamps();
                $table->index('tx_ref');
            });
        }

        if (! Schema::hasTable('ledger_entries')) {
            Schema::create('ledger_entries', function (Blueprint $table): void {
                $table->id();
                $table->string('account_type', 20);
                $table->foreignId('user_id')->nullable()->constrained()->restrictOnDelete();
                $table->foreignId('order_id')->nullable()->constrained()->restrictOnDelete();
                $table->string('source_type', 30);
                $table->unsignedBigInteger('source_id')->nullable();
                $table->string('entry_type', 30);
                $table->decimal('amount', 12, 2);
                $table->string('currency', 3);
                $table->timestamp('available_at')->nullable();
                $table->foreignId('reverses_id')->nullable()->constrained('ledger_entries')->restrictOnDelete();
                $table->string('memo', 500)->nullable();
                $table->timestamp('created_at')->useCurrent();
                $table->unique(['source_type', 'source_id', 'entry_type', 'account_type'], 'ledger_entries_source_unique');
                $table->index(['account_type', 'user_id', 'available_at'], 'ledger_entries_account_index');
            });
        }

        if (! Schema::hasTable('settlements')) {
            Schema::create('settlements', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->unique()->constrained()->restrictOnDelete();
                $table->decimal('gross_amount', 12, 2);
                $table->decimal('platform_fee_amount', 12, 2);
                $table->decimal('broker_earning_amount', 12, 2);
                $table->decimal('seller_net_amount', 12, 2);
                $table->decimal('refunded_amount', 12, 2)->default(0);
                $table->string('currency', 3);
                $table->string('status', 20)->default('held');
                $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('decided_at')->nullable();
                $table->string('note', 1000)->nullable();
                $table->timestamps();
                $table->index('status');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('settlements');
        Schema::dropIfExists('ledger_entries');
        Schema::dropIfExists('payment_attempts');
    }
};
