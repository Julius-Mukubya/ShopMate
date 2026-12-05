<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Batch A. Accounts with history are closed, never deleted. Each column is
 * added only when missing, so the migration can run again after a failure.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            if (! Schema::hasColumn('users', 'closed_at')) {
                $table->timestamp('closed_at')->nullable()->index();
            }
            if (! Schema::hasColumn('users', 'closed_reason')) {
                $table->string('closed_reason', 500)->nullable();
            }
            if (! Schema::hasColumn('users', 'closed_by')) {
                $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('users', 'anonymised_at')) {
                $table->timestamp('anonymised_at')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('closed_by');
            $table->dropIndex(['closed_at']);
            $table->dropColumn(['closed_at', 'closed_reason', 'anonymised_at']);
        });
    }
};
