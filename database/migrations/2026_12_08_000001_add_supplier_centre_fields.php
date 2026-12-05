<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Supplier Centre: the product details a supplier already types into the
 * product form (short description, SKU, size and weight, packaged size and
 * weight, delivery note, low-stock warning) and the shop's delivery and
 * returns wording. All columns are optional, so existing records are unchanged.
 *
 * It can run again over a half-finished attempt: each column and index is
 * checked first (MariaDB cannot undo a failed schema change).
 */
return new class extends Migration
{
    /** @var list<string> */
    private const PRODUCT_COLUMNS = [
        'short_description', 'sku', 'weight_kg', 'length_cm', 'width_cm', 'height_cm',
        'package_weight_kg', 'package_length_cm', 'package_width_cm', 'package_height_cm',
        'delivery_note', 'low_stock_threshold',
    ];

    public function up(): void
    {
        Schema::table('products', function (Blueprint $table): void {
            if (! Schema::hasColumn('products', 'short_description')) {
                $table->string('short_description', 160)->nullable();
            }

            if (! Schema::hasColumn('products', 'sku')) {
                $table->string('sku', 60)->nullable();
            }

            foreach (['weight_kg' => 3, 'package_weight_kg' => 3] as $name => $scale) {
                if (! Schema::hasColumn('products', $name)) {
                    $table->decimal($name, 8, $scale)->nullable();
                }
            }

            foreach (['length_cm', 'width_cm', 'height_cm', 'package_length_cm', 'package_width_cm', 'package_height_cm'] as $name) {
                if (! Schema::hasColumn('products', $name)) {
                    $table->decimal($name, 8, 2)->nullable();
                }
            }

            if (! Schema::hasColumn('products', 'delivery_note')) {
                $table->string('delivery_note', 500)->nullable();
            }

            if (! Schema::hasColumn('products', 'low_stock_threshold')) {
                $table->unsignedInteger('low_stock_threshold')->nullable();
            }
        });

        if (! Schema::hasIndex('products', 'products_seller_sku_unique')) {
            Schema::table('products', function (Blueprint $table): void {
                $table->unique(['seller_id', 'sku'], 'products_seller_sku_unique');
            });
        }

        Schema::table('seller_profiles', function (Blueprint $table): void {
            if (! Schema::hasColumn('seller_profiles', 'delivery_policy')) {
                $table->text('delivery_policy')->nullable();
            }

            if (! Schema::hasColumn('seller_profiles', 'returns_policy')) {
                $table->text('returns_policy')->nullable();
            }
        });
    }

    public function down(): void
    {
        if (Schema::hasIndex('products', 'products_seller_sku_unique')) {
            Schema::table('products', fn (Blueprint $table) => $table->dropUnique('products_seller_sku_unique'));
        }

        $drop = array_values(array_filter(self::PRODUCT_COLUMNS, fn (string $name): bool => Schema::hasColumn('products', $name)));

        if ($drop !== []) {
            Schema::table('products', fn (Blueprint $table) => $table->dropColumn($drop));
        }

        $policies = array_values(array_filter(['delivery_policy', 'returns_policy'], fn (string $name): bool => Schema::hasColumn('seller_profiles', $name)));

        if ($policies !== []) {
            Schema::table('seller_profiles', fn (Blueprint $table) => $table->dropColumn($policies));
        }
    }
};
