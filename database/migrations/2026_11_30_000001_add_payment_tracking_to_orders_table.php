<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            // Lets a repeated checkout reuse the same payment page.
            $table->text('payment_link')->nullable();
            // The cart line to clear once payment is confirmed. Deliberately
            // not a foreign key: the buyer may remove the line at any time.
            $table->unsignedBigInteger('cart_item_id')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['payment_link', 'cart_item_id']);
        });
    }
};
