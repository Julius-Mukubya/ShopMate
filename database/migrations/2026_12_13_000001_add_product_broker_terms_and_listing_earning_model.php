<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Per-product broker terms (earning model, the percentage, a limit on brokers,
 * whether the supplier approves each one), the terms a listing was accepted
 * under, and the terms an order was sold under. Every column is nullable or
 * has a default that keeps today's markup arrangements exactly as they are.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            if (! Schema::hasColumn('products', 'broker_earning_model')) {
                $table->string('broker_earning_model', 20)->default('markup');
            }
            // The most a broker may add (markup) or the share a broker earns (commission).
            if (! Schema::hasColumn('products', 'broker_earning_percent')) {
                $table->decimal('broker_earning_percent', 5, 2)->nullable();
            }
            if (! Schema::hasColumn('products', 'max_brokers')) {
                $table->unsignedSmallInteger('max_brokers')->nullable();
            }
            if (! Schema::hasColumn('products', 'broker_requires_approval')) {
                $table->boolean('broker_requires_approval')->default(false);
            }
        });

        Schema::table('broker_listings', function (Blueprint $table) {
            if (! Schema::hasColumn('broker_listings', 'earning_model')) {
                $table->string('earning_model', 20)->default('markup');
            }
            if (! Schema::hasColumn('broker_listings', 'commission_percent')) {
                $table->decimal('commission_percent', 5, 2)->nullable();
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'broker_earning_model')) {
                $table->string('broker_earning_model', 20)->nullable();
            }
            if (! Schema::hasColumn('orders', 'broker_commission_percent')) {
                $table->decimal('broker_commission_percent', 5, 2)->nullable();
            }
        });

        if (! Schema::hasIndex('broker_listings', 'broker_listings_product_status_index')) {
            Schema::table('broker_listings', function (Blueprint $table) {
                // Counting a product's brokers is the hot path of the limit.
                $table->index(['product_id', 'status'], 'broker_listings_product_status_index');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasIndex('broker_listings', 'broker_listings_product_status_index')) {
            Schema::table('broker_listings', fn (Blueprint $table) => $table->dropIndex('broker_listings_product_status_index'));
        }

        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['broker_earning_model', 'broker_commission_percent']);
        });
        Schema::table('broker_listings', function (Blueprint $table) {
            $table->dropColumn(['earning_model', 'commission_percent']);
        });
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['broker_earning_model', 'broker_earning_percent', 'max_brokers', 'broker_requires_approval']);
        });
    }
};
