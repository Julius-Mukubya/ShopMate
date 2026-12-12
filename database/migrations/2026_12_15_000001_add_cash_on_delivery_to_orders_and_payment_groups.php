<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // How the customer pays, kept apart from whether they have: a cash on delivery order is
        // confirmed at once and stays "pending" until someone records the cash that was collected.
        if (! Schema::hasColumn('orders', 'payment_method')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->string('payment_method', 20)->default('online')->after('payment_status');
            });
        }

        if (! Schema::hasColumn('orders', 'cash_collected_at')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->timestamp('cash_collected_at')->nullable()->after('paid_at');
                $table->foreignId('cash_collected_by')->nullable()->after('cash_collected_at')->constrained('users')->restrictOnDelete();
            });
        }

        if (! Schema::hasColumn('payment_groups', 'method')) {
            Schema::table('payment_groups', function (Blueprint $table): void {
                $table->string('method', 20)->default('online')->after('currency');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('payment_groups', 'method')) {
            Schema::table('payment_groups', function (Blueprint $table): void {
                $table->dropColumn('method');
            });
        }

        if (Schema::hasColumn('orders', 'cash_collected_by')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->dropConstrainedForeignId('cash_collected_by');
                $table->dropColumn('cash_collected_at');
            });
        }

        if (Schema::hasColumn('orders', 'payment_method')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->dropColumn('payment_method');
            });
        }
    }
};
