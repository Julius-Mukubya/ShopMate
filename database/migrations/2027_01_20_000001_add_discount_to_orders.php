<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What a promo code took off an order. The supplier's earnings are worked out
 * on the full price (gross_amount); the customer pays gross_amount less this,
 * and Aire carries the difference out of its own commission.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('orders', 'discount_amount')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->decimal('discount_amount', 12, 2)->default(0)->after('gross_amount');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('orders', 'discount_amount')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->dropColumn('discount_amount');
            });
        }
    }
};
