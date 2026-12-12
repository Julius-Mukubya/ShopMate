<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Where the stock of a cancelled cash on delivery order stands: waiting for the parcel to come back,
        // put back on the shelf (once, with who and when), or never taken in the first place.
        if (! Schema::hasColumn('orders', 'stock_return_status')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->string('stock_return_status', 20)->nullable()->after('cash_collected_by');
                $table->timestamp('stock_restored_at')->nullable()->after('stock_return_status');
                $table->foreignId('stock_restored_by')->nullable()->after('stock_restored_at')->constrained('users')->nullOnDelete();
            });
        }

        // How many in-app reminders the shop has had to record the cash of a delivered order, and the last one.
        if (! Schema::hasColumn('orders', 'cash_reminder_count')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->unsignedTinyInteger('cash_reminder_count')->default(0)->after('stock_restored_by');
                $table->timestamp('cash_reminded_at')->nullable()->after('cash_reminder_count');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('orders', 'cash_reminder_count')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->dropColumn(['cash_reminder_count', 'cash_reminded_at']);
            });
        }

        if (Schema::hasColumn('orders', 'stock_return_status')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->dropConstrainedForeignId('stock_restored_by');
                $table->dropColumn(['stock_return_status', 'stock_restored_at']);
            });
        }
    }
};
