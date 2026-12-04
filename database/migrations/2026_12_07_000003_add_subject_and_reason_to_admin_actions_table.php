<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Batch B. One audit trail for every staff decision: what it was about,
 * why, and in which role. Old rows keep null values. IP addresses are not
 * recorded until a retention period is approved.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('admin_actions', function (Blueprint $table): void {
            if (! Schema::hasColumn('admin_actions', 'subject_type')) {
                $table->string('subject_type', 60)->nullable();
            }
            if (! Schema::hasColumn('admin_actions', 'subject_id')) {
                $table->unsignedBigInteger('subject_id')->nullable();
            }
            if (! Schema::hasColumn('admin_actions', 'reason')) {
                $table->string('reason', 1000)->nullable();
            }
            if (! Schema::hasColumn('admin_actions', 'actor_role')) {
                $table->string('actor_role', 20)->nullable();
            }
        });

        Schema::table('admin_actions', function (Blueprint $table): void {
            if (! Schema::hasIndex('admin_actions', 'admin_actions_subject_index')) {
                $table->index(['subject_type', 'subject_id'], 'admin_actions_subject_index');
            }
            if (! Schema::hasIndex('admin_actions', 'admin_actions_action_index')) {
                $table->index('action', 'admin_actions_action_index');
            }
        });
    }

    public function down(): void
    {
        Schema::table('admin_actions', function (Blueprint $table): void {
            $table->dropIndex('admin_actions_subject_index');
            $table->dropIndex('admin_actions_action_index');
            $table->dropColumn(['subject_type', 'subject_id', 'reason', 'actor_role']);
        });
    }
};
