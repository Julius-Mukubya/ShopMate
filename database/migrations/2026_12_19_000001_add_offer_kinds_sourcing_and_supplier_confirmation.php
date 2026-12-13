<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('request_offers', 'kind')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                // Earlier offers keep the kind "legacy": a price and a note, never a purchasable product.
                $table->string('kind', 20)->default('legacy')->after('offerer_type');
                $table->unsignedInteger('quantity')->nullable()->after('unit_price');
                $table->foreignId('product_id')->nullable()->after('quantity')->constrained('products')->nullOnDelete();
                $table->foreignId('product_variant_id')->nullable()->after('product_id')->constrained('product_variants')->nullOnDelete();
                $table->foreignId('broker_listing_id')->nullable()->after('product_variant_id')->constrained('broker_listings')->nullOnDelete();
                $table->string('name')->nullable()->after('broker_listing_id');
                $table->text('description')->nullable()->after('name');
                $table->json('specifications')->nullable()->after('description');
                $table->unsignedSmallInteger('sourcing_days')->nullable()->after('specifications');
                $table->string('publication', 20)->default('private')->after('sourcing_days');
                $table->foreignId('supplier_id')->nullable()->after('publication')->constrained('users')->nullOnDelete();
                $table->string('supplier_status', 20)->default('not_required')->after('supplier_id');
                $table->timestamp('supplier_confirmed_at')->nullable()->after('supplier_status');
                $table->json('supplier_terms')->nullable()->after('supplier_confirmed_at');
                $table->json('snapshot')->nullable()->after('supplier_terms');
            });
        }

        if (! Schema::hasTable('request_offer_images')) {
            Schema::create('request_offer_images', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('request_offer_id')->constrained('request_offers')->cascadeOnDelete();
                $table->string('disk', 40);
                $table->string('path');
                $table->string('thumbnail_path');
                $table->unsignedSmallInteger('position')->default(0);
                $table->timestamp('created_at')->nullable();
                $table->index(['request_offer_id', 'position'], 'request_offer_images_position_index');
            });
        }

        if (! Schema::hasIndex('request_offers', 'request_offers_supplier_status_index')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                $table->index(['supplier_id', 'supplier_status'], 'request_offers_supplier_status_index');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('request_offer_images');

        if (Schema::hasColumn('request_offers', 'kind')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                $table->dropIndex('request_offers_supplier_status_index');
                $table->dropConstrainedForeignId('product_id');
                $table->dropConstrainedForeignId('product_variant_id');
                $table->dropConstrainedForeignId('broker_listing_id');
                $table->dropConstrainedForeignId('supplier_id');
                $table->dropColumn(['kind', 'quantity', 'name', 'description', 'specifications', 'sourcing_days', 'publication', 'supplier_status', 'supplier_confirmed_at', 'supplier_terms', 'snapshot']);
            });
        }
    }
};
