<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: existing rows stay valid. A null stock quantity means
 * "not tracked yet", so products listed before this change keep selling.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('subcategory')->nullable();
            $table->unsignedInteger('stock_quantity')->nullable();
            $table->unsignedInteger('min_order_quantity')->default(1);
            $table->boolean('is_resellable')->default(true);
            $table->timestamp('archived_at')->nullable()->index();
        });

        Schema::create('product_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('disk');
            $table->string('path');
            $table->string('thumbnail_path');
            $table->unsignedSmallInteger('position')->default(0);
            $table->boolean('is_primary')->default(false);
            $table->timestamps();
        });

        Schema::create('product_variants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('size')->nullable();
            $table->string('color')->nullable();
            // Null means the product's own price.
            $table->decimal('price', 12, 2)->nullable();
            $table->unsignedInteger('stock_quantity')->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();
        });

        Schema::create('stock_reservations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_variant_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('quantity');
            $table->string('status')->default('held');
            $table->timestamp('expires_at');
            $table->timestamps();
            $table->index(['product_id', 'status', 'expires_at']);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('product_variant_id')->nullable()->constrained()->nullOnDelete();
            // Kept as bought, so later product edits do not rewrite history.
            $table->string('product_name')->nullable();
            $table->string('variant_label')->nullable();
        });

        Schema::table('cart_items', function (Blueprint $table) {
            $table->foreignId('product_variant_id')->nullable()->constrained()->cascadeOnDelete();
        });

        // Two variants of one product must be able to sit in the same cart.
        Schema::table('cart_items', function (Blueprint $table) {
            $table->unique(['user_id', 'product_id', 'broker_listing_id', 'product_variant_id'], 'cart_items_line_unique');
            $table->dropUnique(['user_id', 'product_id', 'broker_listing_id']);
        });

        // Lets one account both sell and broker, whatever its main role is.
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('can_sell')->default(false);
            $table->boolean('can_broker')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['can_sell', 'can_broker']));

        Schema::table('cart_items', function (Blueprint $table) {
            $table->unique(['user_id', 'product_id', 'broker_listing_id']);
            $table->dropUnique('cart_items_line_unique');
        });
        Schema::table('cart_items', fn (Blueprint $table) => $table->dropConstrainedForeignId('product_variant_id'));

        Schema::table('orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('product_variant_id');
            $table->dropColumn(['product_name', 'variant_label']);
        });

        Schema::dropIfExists('stock_reservations');
        Schema::dropIfExists('product_variants');
        Schema::dropIfExists('product_images');

        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex(['archived_at']);
            $table->dropColumn(['subcategory', 'stock_quantity', 'min_order_quantity', 'is_resellable', 'archived_at']);
        });
    }
};
