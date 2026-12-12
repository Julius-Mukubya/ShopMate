<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A broker's public shop gets a logo and a cover picture (the name, address and
 * description already live on broker_profiles), and customers can review the
 * broker they bought from. Nothing existing changes. Safe to run again over a
 * half-finished attempt.
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach (['logo_path', 'cover_path'] as $column) {
            if (! Schema::hasColumn('broker_profiles', $column)) {
                Schema::table('broker_profiles', fn (Blueprint $table) => $table->string($column)->nullable());
            }
        }

        if (! Schema::hasTable('broker_reviews')) {
            Schema::create('broker_reviews', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('broker_id')->constrained('users')->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                // One review per delivered order, so only real customers review.
                $table->foreignId('order_id')->unique('broker_reviews_order_unique')->constrained()->cascadeOnDelete();
                $table->unsignedTinyInteger('rating');
                $table->string('comment', 1000)->nullable();
                $table->timestamps();
                $table->index(['broker_id', 'created_at'], 'broker_reviews_broker_created_index');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('broker_reviews');

        foreach (['logo_path', 'cover_path'] as $column) {
            if (Schema::hasColumn('broker_profiles', $column)) {
                Schema::table('broker_profiles', fn (Blueprint $table) => $table->dropColumn($column));
            }
        }
    }
};
