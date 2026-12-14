<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * The confirmed delivery destination of an order, as the customer gave it: directions and landmarks typed in
 * (kept exactly as entered) and the moment the customer confirmed a pinned position. Both belong to the order alone.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            if (! Schema::hasColumn('orders', 'delivery_note')) {
                $table->text('delivery_note')->nullable();
            }

            if (! Schema::hasColumn('orders', 'delivery_confirmed_at')) {
                $table->timestamp('delivery_confirmed_at')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            foreach (['delivery_note', 'delivery_confirmed_at'] as $column) {
                if (Schema::hasColumn('orders', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
