<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('request_notifications')) {
            return;
        }

        // One row per trader and announcement of a request. The unique key is what stops a trader being told twice,
        // however often a job is retried or a request is saved.
        Schema::create('request_notifications', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('sourcing_request_id')->constrained('sourcing_requests')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('kind', 40);
            $table->timestamp('created_at')->nullable();
            $table->unique(['sourcing_request_id', 'user_id', 'kind'], 'request_notifications_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('request_notifications');
    }
};
