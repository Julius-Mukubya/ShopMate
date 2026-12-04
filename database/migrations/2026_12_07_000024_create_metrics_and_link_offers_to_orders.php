<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Batch J. Daily metrics are derived data, rebuilt from the source tables
 * by shopmate:rebuild-metrics. An accepted buyer-request offer can point
 * at the order it led to.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('daily_metrics')) {
            Schema::create('daily_metrics', function (Blueprint $table): void {
                $table->id();
                $table->date('date');
                $table->string('metric', 40);
                $table->string('dimension', 60)->default('');
                $table->decimal('value', 16, 2);
                $table->timestamps();
                $table->unique(['date', 'metric', 'dimension'], 'daily_metrics_unique');
            });
        }

        if (! Schema::hasColumn('request_offers', 'order_id')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                $table->foreignId('order_id')->nullable()->constrained()->restrictOnDelete();
            });
        }
    }

    public function down(): void
    {
        Schema::table('request_offers', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('order_id');
        });
        Schema::dropIfExists('daily_metrics');
    }
};
