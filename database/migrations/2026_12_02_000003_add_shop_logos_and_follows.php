<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('seller_profiles', function (Blueprint $table) {
            $table->string('logo_path')->nullable()->after('description');
        });

        // Shoppers following shops, to find them again.
        Schema::create('shop_follows', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('created_at')->nullable();
            $table->primary(['user_id', 'seller_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shop_follows');

        Schema::table('seller_profiles', function (Blueprint $table) {
            $table->dropColumn('logo_path');
        });
    }
};
