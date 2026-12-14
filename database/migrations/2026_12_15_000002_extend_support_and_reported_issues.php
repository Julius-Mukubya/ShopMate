<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('support_cases', function (Blueprint $table): void {
            if (! Schema::hasColumn('support_cases', 'category')) {
                $table->string('category', 30)->default('other')->after('subject');
            }
            if (! Schema::hasColumn('support_cases', 'first_response_at')) {
                $table->timestamp('first_response_at')->nullable();
            }
            if (! Schema::hasColumn('support_cases', 'due_at')) {
                // When staff must next answer; cleared when they do.
                $table->timestamp('due_at')->nullable();
            }
            if (! Schema::hasColumn('support_cases', 'last_activity_at')) {
                $table->timestamp('last_activity_at')->nullable();
            }
            if (! Schema::hasColumn('support_cases', 'resolved_at')) {
                $table->timestamp('resolved_at')->nullable();
            }
            if (! Schema::hasColumn('support_cases', 'closed_at')) {
                $table->timestamp('closed_at')->nullable();
            }
        });

        if (! Schema::hasIndex('support_cases', 'support_cases_queue_index')) {
            Schema::table('support_cases', function (Blueprint $table): void {
                $table->index(['status', 'due_at'], 'support_cases_queue_index');
                $table->index(['user_id', 'last_activity_at'], 'support_cases_owner_index');
            });
        }

        if (! Schema::hasTable('case_attachments')) {
            Schema::create('case_attachments', function (Blueprint $table): void {
                $table->id();
                // The record the file belongs to: a support case, one of its replies, or an issue report.
                $table->string('attachable_type', 40);
                $table->unsignedBigInteger('attachable_id');
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                $table->string('path', 255);
                $table->string('original_name', 200);
                $table->string('mime', 100);
                $table->unsignedInteger('size');
                $table->timestamp('created_at')->useCurrent();
                $table->index(['attachable_type', 'attachable_id'], 'case_attachments_owner_index');
            });
        }

        // Reported issues are the existing content reports, extended: reports about the platform itself
        // (a broken page, a technical error) as well as about content, with an owner, notes and evidence.
        Schema::table('content_reports', function (Blueprint $table): void {
            if (! Schema::hasColumn('content_reports', 'reference')) {
                $table->string('reference', 20)->nullable()->unique('content_reports_reference_unique');
            }
            if (! Schema::hasColumn('content_reports', 'assigned_to')) {
                $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('content_reports', 'page_url')) {
                $table->string('page_url', 500)->nullable();
            }
        });

        if (! Schema::hasTable('content_report_events')) {
            Schema::create('content_report_events', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('content_report_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
                // created, note (staff only), status, assignment, resolution
                $table->string('kind', 20);
                $table->text('body')->nullable();
                $table->timestamp('created_at')->useCurrent();
                $table->index(['content_report_id', 'id'], 'content_report_events_thread_index');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('content_report_events');
        Schema::dropIfExists('case_attachments');
    }
};
