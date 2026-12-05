<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Batch I. Reviews can be tied to the order that makes them verified and
 * can be hidden by moderators; users can report content; every
 * moderation decision is recorded.
 */
return new class extends Migration
{
    public function up(): void
    {
        $columns = [
            'order_id' => fn (Blueprint $t) => $t->foreignId('order_id')->nullable()->constrained()->nullOnDelete(),
            'status' => fn (Blueprint $t) => $t->string('status', 20)->default('published'),
            'moderation_note' => fn (Blueprint $t) => $t->string('moderation_note', 1000)->nullable(),
        ];

        foreach ($columns as $name => $add) {
            if (! Schema::hasColumn('product_reviews', $name)) {
                Schema::table('product_reviews', fn (Blueprint $table) => $add($table));
            }
        }

        if (! Schema::hasTable('content_reports')) {
            Schema::create('content_reports', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('reporter_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('subject_type', 40);
                $table->unsignedBigInteger('subject_id');
                $table->string('reason', 60);
                $table->string('details', 1000)->nullable();
                $table->string('status', 20)->default('open');
                $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('resolved_at')->nullable();
                $table->string('resolution_note', 1000)->nullable();
                $table->timestamps();
                $table->index(['subject_type', 'subject_id'], 'content_reports_subject_index');
                $table->index('status');
            });
        }

        if (! Schema::hasTable('moderation_actions')) {
            Schema::create('moderation_actions', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('subject_type', 40);
                $table->unsignedBigInteger('subject_id');
                $table->string('action', 30);
                $table->string('reason', 1000);
                $table->foreignId('content_report_id')->nullable()->constrained()->nullOnDelete();
                $table->timestamp('created_at')->useCurrent();
                $table->index(['subject_type', 'subject_id'], 'moderation_actions_subject_index');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('moderation_actions');
        Schema::dropIfExists('content_reports');
        Schema::table('product_reviews', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('order_id');
            $table->dropColumn(['status', 'moderation_note']);
        });
    }
};
