<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('announcements', function (Blueprint $table): void {
            if (! Schema::hasColumn('announcements', 'audiences')) {
                // Who it is for: a list such as ["customers","brokers"]. The older single `audience` column is kept.
                $table->json('audiences')->nullable();
            }
            if (! Schema::hasColumn('announcements', 'starts_at')) {
                $table->dateTime('starts_at')->nullable();
            }
            if (! Schema::hasColumn('announcements', 'ends_at')) {
                $table->dateTime('ends_at')->nullable();
            }
            if (! Schema::hasColumn('announcements', 'archived_at')) {
                $table->dateTime('archived_at')->nullable();
            }
            if (! Schema::hasColumn('announcements', 'link_url')) {
                $table->string('link_url', 300)->nullable();
            }
            if (! Schema::hasColumn('announcements', 'link_label')) {
                $table->string('link_label', 60)->nullable();
            }
            if (! Schema::hasColumn('announcements', 'updated_by')) {
                $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            }
        });

        if (! Schema::hasIndex('announcements', 'announcements_live_index')) {
            Schema::table('announcements', function (Blueprint $table): void {
                $table->index(['status', 'starts_at', 'ends_at'], 'announcements_live_index');
            });
        }

        // Earlier announcements keep working: their single audience becomes a one-item list.
        DB::table('announcements')->whereNull('audiences')->orderBy('id')->each(function (object $row): void {
            DB::table('announcements')->where('id', $row->id)->update(['audiences' => json_encode([$row->audience ?: 'everyone'])]);
        });

        if (! Schema::hasTable('announcement_user')) {
            Schema::create('announcement_user', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('announcement_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                // When the person was sent the in-app notice (once), and when they opened the announcement.
                $table->timestamp('notified_at')->nullable();
                $table->timestamp('viewed_at')->nullable();
                $table->timestamps();
                $table->unique(['announcement_id', 'user_id'], 'announcement_user_unique');
                $table->index(['user_id', 'viewed_at'], 'announcement_user_viewed_index');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('announcement_user');
    }
};
