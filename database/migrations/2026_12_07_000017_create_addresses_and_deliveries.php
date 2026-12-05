<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Batch F. Saved delivery addresses; deliveries and their history. */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('user_addresses')) {
            Schema::create('user_addresses', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('label', 60)->nullable();
                $table->string('recipient_name', 150)->nullable();
                $table->string('phone', 32);
                $table->string('address', 500);
                $table->string('city', 100);
                $table->string('district', 100)->nullable();
                $table->boolean('is_default')->default(false);
                $table->timestamps();
                $table->index(['user_id', 'is_default'], 'user_addresses_user_default_index');
            });
        }

        if (! Schema::hasTable('deliveries')) {
            Schema::create('deliveries', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->unique()->constrained()->restrictOnDelete();
                $table->string('method', 20)->default('supplier');
                $table->string('carrier', 150)->nullable();
                $table->string('tracking_reference', 120)->nullable();
                $table->string('recipient_phone', 32)->nullable();
                $table->string('address', 500)->nullable();
                $table->string('city', 100)->nullable();
                $table->string('status', 20)->default('pending');
                $table->timestamp('dispatched_at')->nullable();
                $table->timestamp('delivered_at')->nullable();
                $table->string('proof_note', 500)->nullable();
                $table->boolean('backfilled')->default(false);
                $table->timestamps();
                $table->index('status');
            });
        }

        if (! Schema::hasTable('delivery_events')) {
            Schema::create('delivery_events', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('delivery_id')->constrained()->restrictOnDelete();
                $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('from_status', 20)->nullable();
                $table->string('to_status', 20);
                $table->string('note', 500)->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('delivery_events');
        Schema::dropIfExists('deliveries');
        Schema::dropIfExists('user_addresses');
    }
};
