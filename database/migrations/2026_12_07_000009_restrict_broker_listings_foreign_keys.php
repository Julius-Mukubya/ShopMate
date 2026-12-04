<?php

use App\Support\Database\ForeignKeys;
use Illuminate\Database\Migrations\Migration;

/**
 * Batch C. The database refuses to delete a broker_listings row's parent while
 * the history points at it. Keys that already restrict are skipped and
 * missing keys are added, so a stopped run can simply run again.
 */
return new class extends Migration
{
    public function up(): void
    {
        ForeignKeys::set('broker_listings', [
            'broker_id' => ['users', 'restrict'],
            'seller_id' => ['users', 'restrict'],
            'product_id' => ['products', 'restrict'],
            'broker_application_id' => ['broker_applications', 'restrict'],
        ]);
    }

    public function down(): void
    {
        ForeignKeys::set('broker_listings', [
            'broker_id' => ['users', 'cascade'],
            'seller_id' => ['users', 'cascade'],
            'product_id' => ['products', 'cascade'],
            'broker_application_id' => ['broker_applications', 'cascade'],
        ]);
    }
};
