<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Shopper-facing details (brand, condition, who it is for, material,
 * occasions, Made in Uganda, handmade) as name/value rows, so a product can
 * have several values for one name and filters can count matches. Also an
 * optional original price for discounts.
 *
 * Fashion's "Women" and "Men" subcategories become the "For" detail, since
 * fashion subcategories now describe the kind of item (Dresses, Shoes...).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('product_details', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('name', 40);
            $table->string('value', 80);
            $table->unique(['product_id', 'name', 'value']);
            $table->index(['name', 'value']);
        });

        Schema::table('products', function (Blueprint $table) {
            $table->decimal('compare_at_price', 12, 2)->nullable()->after('price');
        });

        foreach (['Women' => 'women', 'Men' => 'men'] as $subcategory => $audience) {
            $ids = DB::table('products')
                ->where('category', 'fashion')
                ->where('subcategory', $subcategory)
                ->pluck('id');

            foreach ($ids as $id) {
                DB::table('product_details')->insertOrIgnore([
                    'product_id' => $id, 'name' => 'audience', 'value' => $audience,
                ]);
            }

            DB::table('products')->whereIn('id', $ids)->update(['subcategory' => null]);
        }
    }

    public function down(): void
    {
        Schema::table('products', fn (Blueprint $table) => $table->dropColumn('compare_at_price'));
        Schema::dropIfExists('product_details');
    }
};
