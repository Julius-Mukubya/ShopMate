<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Batch H. Conversations between people, optionally about an order or a
 * product. Old store messages stay where they are and are copied by
 * shopmate:copy-store-messages, never moved.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('conversations')) {
            Schema::create('conversations', function (Blueprint $table): void {
                $table->id();
                $table->string('subject', 200)->nullable();
                $table->foreignId('order_id')->nullable()->constrained()->restrictOnDelete();
                $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
                $table->string('pair_key', 64)->nullable()->unique();
                $table->timestamp('last_message_at')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('conversation_participants')) {
            Schema::create('conversation_participants', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('conversation_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->timestamp('last_read_at')->nullable();
                $table->unique(['conversation_id', 'user_id'], 'conversation_participants_unique');
            });
        }

        if (! Schema::hasTable('conversation_messages')) {
            Schema::create('conversation_messages', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('conversation_id')->constrained()->cascadeOnDelete();
                $table->foreignId('sender_id')->nullable()->constrained('users')->nullOnDelete();
                $table->text('body');
                $table->foreignId('store_message_id')->nullable()->unique()->constrained()->nullOnDelete();
                $table->timestamp('hidden_at')->nullable();
                $table->timestamps();
                $table->index(['conversation_id', 'created_at'], 'conversation_messages_thread_index');
            });
        }

        if (! Schema::hasTable('notification_preferences')) {
            Schema::create('notification_preferences', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('topic', 40);
                $table->boolean('in_app')->default(true);
                $table->boolean('email')->default(false);
                $table->boolean('sms')->default(false);
                $table->timestamps();
                $table->unique(['user_id', 'topic'], 'notification_preferences_user_topic_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_preferences');
        Schema::dropIfExists('conversation_messages');
        Schema::dropIfExists('conversation_participants');
        Schema::dropIfExists('conversations');
    }
};
