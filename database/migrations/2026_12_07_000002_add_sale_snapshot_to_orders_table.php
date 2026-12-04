<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Batch A. What each order was sold at. Existing orders are not
 * backfilled: their sale-time values were never stored, and copying
 * today's prices or settings would invent history. They keep
 * snapshot_version 0 ("recorded before snapshots").
 */
return new class extends Migration
{
    public function up(): void
    {
        $columns = [
            'snapshot_version' => fn (Blueprint $t) => $t->unsignedTinyInteger('snapshot_version')->default(0),
            'base_unit_price' => fn (Blueprint $t) => $t->decimal('base_unit_price', 12, 2)->nullable(),
            'broker_markup_percent' => fn (Blueprint $t) => $t->decimal('broker_markup_percent', 5, 2)->nullable(),
            'platform_fee_percent' => fn (Blueprint $t) => $t->decimal('platform_fee_percent', 5, 2)->nullable(),
            'shop_name' => fn (Blueprint $t) => $t->string('shop_name')->nullable(),
            'buyer_name' => fn (Blueprint $t) => $t->string('buyer_name')->nullable(),
            'broker_name' => fn (Blueprint $t) => $t->string('broker_name')->nullable(),
            'snapshot' => fn (Blueprint $t) => $t->json('snapshot')->nullable(),
        ];

        foreach ($columns as $name => $add) {
            if (! Schema::hasColumn('orders', $name)) {
                Schema::table('orders', fn (Blueprint $table) => $add($table));
            }
        }
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            $table->dropColumn([
                'snapshot_version', 'base_unit_price', 'broker_markup_percent', 'platform_fee_percent',
                'shop_name', 'buyer_name', 'broker_name', 'snapshot',
            ]);
        });
    }
};
