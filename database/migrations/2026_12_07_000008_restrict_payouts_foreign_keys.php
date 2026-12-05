<?php

use App\Support\Database\ForeignKeys;
use Illuminate\Database\Migrations\Migration;

/**
 * Batch C. The database refuses to delete a payouts row's parent while
 * the history points at it. Keys that already restrict are skipped and
 * missing keys are added, so a stopped run can simply run again.
 */
return new class extends Migration
{
    public function up(): void
    {
        ForeignKeys::set('payouts', [
            'user_id' => ['users', 'restrict'],
        ]);
    }

    public function down(): void
    {
        ForeignKeys::set('payouts', [
            'user_id' => ['users', 'cascade'],
        ]);
    }
};
