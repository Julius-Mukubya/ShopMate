<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Commission rules, what suppliers owe on cash orders, and how they pay it. Additive and safe to run again. */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('commission_rules')) {
            Schema::create('commission_rules', function (Blueprint $table): void {
                $table->id();
                $table->string('reference', 30)->unique('commission_rules_reference_unique');
                $table->string('name', 150);
                $table->string('action', 10);
                $table->decimal('percent', 5, 2)->nullable();
                $table->decimal('fixed_amount', 12, 2)->nullable();
                $table->decimal('min_amount', 12, 2)->nullable();
                $table->decimal('max_amount', 12, 2)->nullable();
                // What the rule applies to; an empty one means "any".
                $table->string('district', 100)->nullable();
                $table->string('category', 100)->nullable();
                $table->unsignedBigInteger('product_id')->nullable();
                $table->unsignedBigInteger('supplier_id')->nullable();
                $table->unsignedBigInteger('broker_id')->nullable();
                $table->string('payment_method', 20)->nullable();
                $table->unsignedSmallInteger('specificity')->default(0);
                $table->dateTime('starts_at');
                $table->dateTime('ends_at')->nullable();
                $table->string('status', 10)->default('active');
                $table->string('reason', 500);
                $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
                $table->foreignId('ended_by')->nullable()->constrained('users')->restrictOnDelete();
                $table->dateTime('ended_at')->nullable();
                $table->string('ended_reason', 500)->nullable();
                $table->timestamps();
                $table->index(['status', 'starts_at'], 'commission_rules_live_index');
            });
        }

        if (! Schema::hasColumn('orders', 'commission_rule_id')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->unsignedBigInteger('commission_rule_id')->nullable();
            });
        }

        if (! Schema::hasColumn('orders', 'commission_standard_amount')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->decimal('commission_standard_amount', 12, 2)->nullable();
            });
        }

        if (! Schema::hasIndex('orders', 'orders_commission_rule_index')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->index('commission_rule_id', 'orders_commission_rule_index');
            });
        }

        if (! Schema::hasTable('commission_receivables')) {
            Schema::create('commission_receivables', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->unique('commission_receivables_order_unique')->constrained()->restrictOnDelete();
                $table->foreignId('supplier_id')->constrained('users')->restrictOnDelete();
                $table->decimal('amount', 12, 2);
                $table->decimal('paid_amount', 12, 2)->default(0);
                $table->decimal('waived_amount', 12, 2)->default(0);
                $table->string('status', 10)->default('due');
                $table->dateTime('due_at');
                $table->dateTime('settled_at')->nullable();
                $table->dateTime('reminded_at')->nullable();
                $table->timestamps();
                $table->index(['supplier_id', 'status'], 'commission_receivables_supplier_index');
                $table->index(['status', 'due_at'], 'commission_receivables_due_index');
            });
        }

        if (! Schema::hasTable('commission_payments')) {
            Schema::create('commission_payments', function (Blueprint $table): void {
                $table->id();
                $table->string('reference', 30)->unique('commission_payments_reference_unique');
                $table->foreignId('supplier_id')->constrained('users')->restrictOnDelete();
                $table->decimal('amount', 12, 2);
                $table->string('method', 20);
                $table->string('external_reference', 100)->nullable();
                $table->string('note', 500);
                $table->foreignId('recorded_by')->constrained('users')->restrictOnDelete();
                $table->dateTime('created_at');
                $table->unique(['method', 'external_reference'], 'commission_payments_external_unique');
                $table->index(['supplier_id', 'created_at'], 'commission_payments_supplier_index');
            });
        }

        if (! Schema::hasTable('commission_allocations')) {
            Schema::create('commission_allocations', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('commission_payment_id')->constrained()->restrictOnDelete();
                $table->foreignId('commission_receivable_id')->constrained()->restrictOnDelete();
                $table->decimal('amount', 12, 2);
                $table->dateTime('created_at');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('commission_allocations');
        Schema::dropIfExists('commission_payments');
        Schema::dropIfExists('commission_receivables');
        // Orders keep their columns: they are part of what was charged.
        Schema::dropIfExists('commission_rules');
    }
};
