<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A record of security-relevant sign-in events: who signed in and how, failed
 * attempts, Google links, password changes and two-factor use. It holds no
 * email addresses, passwords, codes or tokens.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('auth_events')) {
            return;
        }

        Schema::create('auth_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('event', 40);
            $table->string('method', 20)->nullable();
            $table->string('ip', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->json('details')->nullable();
            $table->timestamp('created_at')->nullable();

            $table->index(['user_id', 'created_at'], 'auth_events_user_time_idx');
            $table->index(['event', 'created_at'], 'auth_events_event_time_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('auth_events');
    }
};
