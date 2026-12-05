<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Batch B. The history of every order. Append-only. */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('order_events')) {
            Schema::create('order_events', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->constrained()->restrictOnDelete();
                $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('actor_type', 20);
                $table->string('type', 40);
                $table->string('from_status', 30)->nullable();
                $table->string('to_status', 30)->nullable();
                $table->string('from_payment_status', 20)->nullable();
                $table->string('to_payment_status', 20)->nullable();
                $table->string('note', 500)->nullable();
                $table->json('meta')->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }

        Schema::table('order_events', function (Blueprint $table): void {
            if (! Schema::hasIndex('order_events', 'order_events_order_id_created_at_index')) {
                $table->index(['order_id', 'created_at'], 'order_events_order_id_created_at_index');
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_events');
    }
};
