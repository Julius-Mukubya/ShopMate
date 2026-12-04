<?php

use App\Support\Database\ForeignKeys;
use Illuminate\Database\Migrations\Migration;

/**
 * Batch C. The database refuses to delete a stock_reservations row's parent while
 * the history points at it. Keys that already restrict are skipped and
 * missing keys are added, so a stopped run can simply run again.
 */
return new class extends Migration
{
    public function up(): void
    {
        ForeignKeys::set('stock_reservations', [
            'order_id' => ['orders', 'restrict'],
            'product_id' => ['products', 'restrict'],
        ]);
    }

    public function down(): void
    {
        ForeignKeys::set('stock_reservations', [
            'order_id' => ['orders', 'cascade'],
            'product_id' => ['products', 'cascade'],
        ]);
    }
};
