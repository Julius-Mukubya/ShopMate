<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * Location foundation. Four places are kept apart:
 *  - customer_locations.kind = current: where a customer was when they allowed their device to share it
 *  - customer_locations.kind = registration: a one-time snapshot taken when the account was created
 *  - orders.delivery_*: where that order is to be delivered (a snapshot of its own, never rewritten)
 *  - seller_profiles / broker_profiles: where a business operates (already recorded)
 * Coordinates of a "current" capture are rounded and are removed after the retention period; the derived area stays.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('customer_locations')) {
            Schema::create('customer_locations', function (Blueprint $table): void {
                $table->id();
                $table->unsignedBigInteger('user_id')->nullable();
                $table->string('visitor_id', 40)->nullable();
                $table->string('kind', 12);
                $table->decimal('latitude', 9, 6)->nullable();
                $table->decimal('longitude', 9, 6)->nullable();
                $table->unsignedInteger('accuracy_m')->nullable();
                $table->timestamp('captured_at');
                $table->string('country', 60)->nullable();
                $table->string('region', 100)->nullable();
                $table->string('district', 100)->nullable();
                $table->string('city', 100)->nullable();
                $table->string('town', 100)->nullable();
                $table->string('division', 100)->nullable();
                $table->string('geocoder', 30)->nullable();
                $table->string('resolution', 12)->default('unresolved');
                $table->index(['user_id', 'kind', 'captured_at'], 'customer_locations_user');
                $table->index(['visitor_id', 'kind', 'captured_at'], 'customer_locations_visitor');
                $table->index(['kind', 'captured_at'], 'customer_locations_kind_time');
                $table->index(['district', 'kind', 'captured_at'], 'customer_locations_district');
            });
        }

        Schema::table('orders', function (Blueprint $table): void {
            if (! Schema::hasColumn('orders', 'delivery_latitude')) {
                $table->decimal('delivery_latitude', 9, 6)->nullable();
                $table->decimal('delivery_longitude', 9, 6)->nullable();
                $table->unsignedInteger('delivery_accuracy_m')->nullable();
                $table->string('delivery_location_source', 12)->nullable();
                $table->string('delivery_district', 100)->nullable();
            }
        });

        Schema::table('analytics_sessions', function (Blueprint $table): void {
            if (! Schema::hasColumn('analytics_sessions', 'district')) {
                $table->string('district', 100)->nullable();
                $table->string('city', 100)->nullable();
            }
        });

        if (! Schema::hasIndex('analytics_sessions', 'analytics_sessions_district')) {
            Schema::table('analytics_sessions', function (Blueprint $table): void {
                $table->index(['district', 'started_at'], 'analytics_sessions_district');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasIndex('analytics_sessions', 'analytics_sessions_district')) {
            Schema::table('analytics_sessions', fn (Blueprint $table) => $table->dropIndex('analytics_sessions_district'));
        }

        Schema::table('analytics_sessions', function (Blueprint $table): void {
            if (Schema::hasColumn('analytics_sessions', 'district')) {
                $table->dropColumn(['district', 'city']);
            }
        });

        Schema::table('orders', function (Blueprint $table): void {
            if (Schema::hasColumn('orders', 'delivery_latitude')) {
                $table->dropColumn(['delivery_latitude', 'delivery_longitude', 'delivery_accuracy_m', 'delivery_location_source', 'delivery_district']);
            }
        });

        Schema::dropIfExists('customer_locations');
    }
};
