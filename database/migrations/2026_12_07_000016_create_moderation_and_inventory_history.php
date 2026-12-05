<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Batch E. Product moderation history and stock movements. Append-only. */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('product_moderation_events')) {
            Schema::create('product_moderation_events', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('product_id')->constrained()->restrictOnDelete();
                $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('from_status', 20)->nullable();
                $table->string('to_status', 20);
                $table->string('note', 1000)->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }

        if (! Schema::hasTable('inventory_movements')) {
            Schema::create('inventory_movements', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('product_id')->constrained()->restrictOnDelete();
                $table->foreignId('product_variant_id')->nullable()->constrained()->nullOnDelete();
                $table->foreignId('order_id')->nullable()->constrained()->restrictOnDelete();
                $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('type', 20);
                $table->integer('quantity');
                $table->integer('balance_after')->nullable();
                $table->string('note', 500)->nullable();
                $table->timestamp('created_at')->useCurrent();
                $table->index(['product_id', 'created_at'], 'inventory_movements_product_created_index');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_movements');
        Schema::dropIfExists('product_moderation_events');
    }
};
