<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A unique index treats every NULL as different, so one over the nullable
 * broker and variant columns cannot stop duplicate cart lines. `line_key`
 * spells out the same three things with no NULLs.
 *
 * Each step checks what already exists, so this can be run again if it stops
 * part way: MariaDB commits schema changes as it goes.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('cart_items', 'line_key')) {
            Schema::table('cart_items', fn (Blueprint $table) => $table->string('line_key', 64)->nullable());
        }

        DB::transaction(fn () => $this->mergeAndFill());

        Schema::table('cart_items', fn (Blueprint $table) => $table->string('line_key', 64)->nullable(false)->change());

        // The new index goes on first: the user_id foreign key needs one at all times.
        if (! Schema::hasIndex('cart_items', 'cart_items_user_line_unique')) {
            Schema::table('cart_items', fn (Blueprint $table) => $table->unique(['user_id', 'line_key'], 'cart_items_user_line_unique'));
        }

        if (Schema::hasIndex('cart_items', 'cart_items_line_unique')) {
            Schema::table('cart_items', fn (Blueprint $table) => $table->dropUnique('cart_items_line_unique'));
        }
    }

    public function down(): void
    {
        Schema::table('cart_items', function (Blueprint $table) {
            $table->unique(['user_id', 'product_id', 'broker_listing_id', 'product_variant_id'], 'cart_items_line_unique');
        });
        Schema::table('cart_items', function (Blueprint $table) {
            $table->dropUnique('cart_items_user_line_unique');
        });
        Schema::table('cart_items', fn (Blueprint $table) => $table->dropColumn('line_key'));
    }

    /**
     * Existing duplicates become one line holding the total quantity, and any
     * order waiting to clear a removed line is pointed at the one kept.
     */
    private function mergeAndFill(): void
    {
        $lines = DB::table('cart_items')
            ->orderBy('id')
            ->get(['id', 'user_id', 'product_id', 'broker_listing_id', 'product_variant_id', 'quantity'])
            ->groupBy(fn (object $line): string => implode(':', [
                $line->user_id,
                $line->product_id,
                $line->broker_listing_id ?? 0,
                $line->product_variant_id ?? 0,
            ]));

        foreach ($lines as $group => $duplicates) {
            $kept = $duplicates->first();
            $removed = $duplicates->slice(1)->pluck('id')->all();

            if ($removed !== []) {
                DB::table('orders')->whereIn('cart_item_id', $removed)->update(['cart_item_id' => $kept->id]);
                DB::table('cart_items')->whereIn('id', $removed)->delete();
            }

            DB::table('cart_items')->where('id', $kept->id)->update([
                'line_key' => substr((string) $group, strlen($kept->user_id.':')),
                'quantity' => min(1000, (int) $duplicates->sum('quantity')),
            ]);
        }
    }
};
