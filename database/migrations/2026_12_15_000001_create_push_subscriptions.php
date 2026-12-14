<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('push_subscriptions')) {
            Schema::create('push_subscriptions', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                // One browser on one device. The hash makes the long endpoint URL unique and indexable.
                $table->char('endpoint_hash', 64)->unique('push_subscriptions_endpoint_unique');
                $table->text('endpoint');
                $table->text('public_key');
                $table->text('auth_token');
                $table->string('content_encoding', 20)->default('aes128gcm');
                $table->string('device_label', 120)->nullable();
                $table->unsignedSmallInteger('failures')->default(0);
                $table->timestamp('last_success_at')->nullable();
                $table->timestamp('last_failure_at')->nullable();
                $table->string('last_failure', 255)->nullable();
                $table->timestamp('disabled_at')->nullable();
                $table->timestamps();
                $table->index(['user_id', 'disabled_at'], 'push_subscriptions_user_active_index');
            });
        }

        if (! Schema::hasColumn('notification_preferences', 'push')) {
            Schema::table('notification_preferences', function (Blueprint $table): void {
                $table->boolean('push')->default(true)->after('in_app');
            });
        }

        if (! Schema::hasIndex('notifications', 'notifications_unread_index')) {
            Schema::table('notifications', function (Blueprint $table): void {
                $table->index(['notifiable_type', 'notifiable_id', 'read_at'], 'notifications_unread_index');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('push_subscriptions');
    }
};
