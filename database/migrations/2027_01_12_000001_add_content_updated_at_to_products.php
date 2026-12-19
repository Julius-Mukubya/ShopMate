<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * When a product last changed in a way a search engine would care about (its words, price, availability, photos or
 * status), kept apart from updated_at, which also moves with every sale. The sitemap reports it as "last modified".
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('products', 'content_updated_at')) {
            Schema::table('products', function (Blueprint $table): void {
                $table->dateTime('content_updated_at')->nullable();
            });
        }

        DB::table('products')->whereNull('content_updated_at')->update(['content_updated_at' => DB::raw('updated_at')]);
    }

    public function down(): void
    {
        if (Schema::hasColumn('products', 'content_updated_at')) {
            Schema::table('products', function (Blueprint $table): void {
                $table->dropColumn('content_updated_at');
            });
        }
    }
};
