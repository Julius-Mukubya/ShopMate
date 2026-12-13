<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('request_offers', 'selected_at')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                $table->timestamp('selected_at')->nullable()->after('reconfirm_required_at');
                $table->timestamp('selection_expires_at')->nullable()->after('selected_at');
                // One selected offer per request, kept by the database as well as by the code.
                $table->unsignedTinyInteger('selected_slot')->nullable()->after('selection_expires_at');
                $table->timestamp('availability_confirmed_at')->nullable()->after('selected_slot');
                $table->string('ended_reason', 30)->nullable()->after('availability_confirmed_at');
            });
        }

        if (! Schema::hasIndex('request_offers', 'request_offers_selected_unique')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                $table->unique(['sourcing_request_id', 'selected_slot'], 'request_offers_selected_unique');
            });
        }

        if (! Schema::hasColumn('sourcing_requests', 'closed_reason')) {
            Schema::table('sourcing_requests', function (Blueprint $table): void {
                $table->string('closed_reason', 30)->nullable()->after('completed_at');
            });
        }

        if (! Schema::hasColumn('products', 'visibility')) {
            Schema::table('products', function (Blueprint $table): void {
                // "public" products are in the catalogue. "request_only" ones exist for one customer's request;
                // "public_requested" ones were sent for the usual review and become public if it approves them.
                $table->string('visibility', 20)->default('public')->after('status')->index('products_visibility_index');
                $table->foreignId('request_offer_id')->nullable()->after('visibility')->constrained('request_offers')->nullOnDelete();
            });
        }

        if (! Schema::hasColumn('cart_items', 'request_offer_id')) {
            Schema::table('cart_items', function (Blueprint $table): void {
                $table->foreignId('request_offer_id')->nullable()->after('broker_listing_id')->constrained('request_offers')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('cart_items', 'request_offer_id')) {
            Schema::table('cart_items', fn (Blueprint $table) => $table->dropConstrainedForeignId('request_offer_id'));
        }

        if (Schema::hasColumn('products', 'visibility')) {
            Schema::table('products', function (Blueprint $table): void {
                $table->dropConstrainedForeignId('request_offer_id');
                $table->dropIndex('products_visibility_index');
                $table->dropColumn('visibility');
            });
        }

        if (Schema::hasColumn('sourcing_requests', 'closed_reason')) {
            Schema::table('sourcing_requests', fn (Blueprint $table) => $table->dropColumn('closed_reason'));
        }

        if (Schema::hasColumn('request_offers', 'selected_at')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                $table->dropUnique('request_offers_selected_unique');
                $table->dropColumn(['selected_at', 'selection_expires_at', 'selected_slot', 'availability_confirmed_at', 'ended_reason']);
            });
        }
    }
};
