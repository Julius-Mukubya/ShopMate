<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('seller_profiles', function (Blueprint $table): void {
            $table->string('broker_pricing_model')->nullable()->default(null)->change();
            $table->decimal('default_commission_rate', 5, 2)->nullable()->default(null)->change();
            $table->decimal('max_markup_percent', 5, 2)->nullable()->default(null)->change();
            $table->decimal('min_order_value', 12, 2)->nullable()->default(null)->change();
        });

        Schema::create('shop_memberships', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('shop_id')->constrained('seller_profiles')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role')->default('owner');
            $table->timestamps();
            $table->unique(['shop_id', 'user_id']);
        });

        // Link real existing shops to their owners; never manufacture shop data.
        DB::table('seller_profiles')->select(['id', 'user_id'])->orderBy('id')->chunkById(500, function ($shops): void {
            $now = now();
            DB::table('shop_memberships')->insert($shops->map(fn ($shop): array => [
                'shop_id' => $shop->id,
                'user_id' => $shop->user_id,
                'role' => 'owner',
                'created_at' => $now,
                'updated_at' => $now,
            ])->all());
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shop_memberships');
        // Keep commercial terms nullable: restoring mandatory defaults would
        // assign unapproved terms to shops opened since this migration.
    }
};
