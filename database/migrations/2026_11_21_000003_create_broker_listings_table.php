<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('broker_listings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('broker_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
            $table->foreignId('broker_application_id')->constrained('broker_applications')->cascadeOnDelete();
            $table->decimal('markup_percent', 5, 2)->default(0.00);
            $table->decimal('listing_price', 12, 2);
            $table->string('status')->default('active')->index();
            $table->timestamps();

            $table->unique(['broker_id', 'product_id']);
            $table->index(['seller_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('broker_listings');
    }
};
