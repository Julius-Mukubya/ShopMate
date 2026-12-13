<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Two kinds of homepage banner: "custom" (heading, description, button and colours built in Aire, the only kind until now)
 * and "image" (one finished advertisement used whole). Every existing banner stays a custom banner. An image banner may
 * also have its own picture for phones and a description for screen readers.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('banners', function (Blueprint $table): void {
            if (! Schema::hasColumn('banners', 'kind')) {
                $table->string('kind', 10)->default('custom')->after('placement');
            }

            if (! Schema::hasColumn('banners', 'mobile_image_path')) {
                $table->string('mobile_image_path')->nullable()->after('image_path');
            }

            if (! Schema::hasColumn('banners', 'alt_text')) {
                $table->string('alt_text', 200)->nullable()->after('subtitle');
            }
        });
    }

    public function down(): void
    {
        Schema::table('banners', function (Blueprint $table): void {
            foreach (['kind', 'mobile_image_path', 'alt_text'] as $column) {
                if (Schema::hasColumn('banners', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
