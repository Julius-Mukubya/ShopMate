<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('shipping_address')->nullable()->after('currency');
            $table->string('shipping_city')->nullable()->after('shipping_address');
            $table->string('shipping_phone')->nullable()->after('shipping_city');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('shipping_address')->nullable()->after('role');
            $table->string('shipping_city')->nullable()->after('shipping_address');
            $table->string('phone')->nullable()->after('shipping_city');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['shipping_address', 'shipping_city', 'shipping_phone']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['shipping_address', 'shipping_city', 'phone']);
        });
    }
};
