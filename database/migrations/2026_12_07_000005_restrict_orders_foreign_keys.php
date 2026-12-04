<?php

use App\Support\Database\ForeignKeys;
use Illuminate\Database\Migrations\Migration;

/**
 * Batch C. The database refuses to delete a orders row's parent while
 * the history points at it. Keys that already restrict are skipped and
 * missing keys are added, so a stopped run can simply run again.
 */
return new class extends Migration
{
    public function up(): void
    {
        ForeignKeys::set('orders', [
            'buyer_id' => ['users', 'restrict'],
            'seller_id' => ['users', 'restrict'],
            'product_id' => ['products', 'restrict'],
            'broker_id' => ['users', 'restrict'],
        ]);
    }

    public function down(): void
    {
        ForeignKeys::set('orders', [
            'buyer_id' => ['users', 'cascade'],
            'seller_id' => ['users', 'cascade'],
            'product_id' => ['products', 'cascade'],
            'broker_id' => ['users', 'set null'],
        ]);
    }
};
