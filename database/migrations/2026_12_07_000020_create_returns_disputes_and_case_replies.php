<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Batch H. Returns, disputes with evidence, and support case replies. */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('return_requests')) {
            Schema::create('return_requests', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->constrained()->restrictOnDelete();
                $table->foreignId('requested_by')->constrained('users')->restrictOnDelete();
                $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
                $table->unsignedInteger('quantity')->default(1);
                $table->string('reason', 1000);
                $table->string('status', 20)->default('requested');
                $table->string('decision_note', 1000)->nullable();
                $table->timestamp('decided_at')->nullable();
                $table->timestamps();
                $table->index('status');
            });
        }

        if (! Schema::hasTable('disputes')) {
            Schema::create('disputes', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->constrained()->restrictOnDelete();
                $table->foreignId('opened_by')->constrained('users')->restrictOnDelete();
                $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('refund_id')->nullable()->constrained()->restrictOnDelete();
                $table->string('reason', 60);
                $table->text('description');
                $table->string('status', 20)->default('open');
                $table->string('resolution', 30)->nullable();
                $table->string('resolution_note', 1000)->nullable();
                $table->timestamp('resolved_at')->nullable();
                $table->timestamps();
                $table->index('status');
            });
        }

        if (! Schema::hasTable('dispute_evidence')) {
            Schema::create('dispute_evidence', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('dispute_id')->constrained()->restrictOnDelete();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $table->text('body')->nullable();
                $table->string('disk', 30)->nullable();
                $table->string('path')->nullable();
                $table->string('original_name')->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }

        if (! Schema::hasTable('support_case_replies')) {
            Schema::create('support_case_replies', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('support_case_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $table->text('body');
                $table->boolean('is_internal')->default(false);
                $table->timestamp('created_at')->useCurrent();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('support_case_replies');
        Schema::dropIfExists('dispute_evidence');
        Schema::dropIfExists('disputes');
        Schema::dropIfExists('return_requests');
    }
};
