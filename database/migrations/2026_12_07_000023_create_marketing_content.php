<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Batch I. Homepage banners, featured placements and announcements. */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('banners')) {
            Schema::create('banners', function (Blueprint $table): void {
                $table->id();
                $table->string('title', 150);
                $table->string('subtitle', 300)->nullable();
                $table->string('image_path')->nullable();
                $table->string('link_url', 500)->nullable();
                $table->string('placement', 30)->default('home_hero');
                $table->unsignedInteger('position')->default(0);
                $table->boolean('is_active')->default(false);
                $table->date('starts_on')->nullable();
                $table->date('ends_on')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('featured_placements')) {
            Schema::create('featured_placements', function (Blueprint $table): void {
                $table->id();
                $table->string('subject_type', 20);
                $table->unsignedBigInteger('subject_id');
                $table->string('slot', 30)->default('home');
                $table->unsignedInteger('position')->default(0);
                $table->date('starts_on')->nullable();
                $table->date('ends_on')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->unique(['subject_type', 'subject_id', 'slot'], 'featured_placements_subject_slot_unique');
            });
        }

        if (! Schema::hasTable('announcements')) {
            Schema::create('announcements', function (Blueprint $table): void {
                $table->id();
                $table->string('title', 150);
                $table->text('body');
                $table->string('audience', 20)->default('everyone');
                $table->string('status', 20)->default('draft');
                $table->timestamp('published_at')->nullable();
                $table->unsignedInteger('recipients_count')->default(0);
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('announcements');
        Schema::dropIfExists('featured_placements');
        Schema::dropIfExists('banners');
    }
};
