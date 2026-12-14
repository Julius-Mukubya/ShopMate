<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Aire BI: behavioural events, sessions, order attributions, daily aggregates,
 * insights, marketing spend, processing runs and exports. Authoritative records
 * (orders, payments, ledger…) are never copied: reports read them where they are.
 * Every step can run again over a half-finished earlier attempt.
 */
return new class extends Migration
{
    public function up(): void
    {
        // One row per thing that happened. `dedupe_key` makes a retry, refresh or replay a no-op.
        if (! Schema::hasTable('analytics_events')) {
            Schema::create('analytics_events', function (Blueprint $table): void {
                $table->id();
                $table->string('dedupe_key', 64)->unique('analytics_events_dedupe');
                $table->string('name', 40);
                $table->unsignedSmallInteger('schema_version')->default(1);
                $table->timestamp('occurred_at');
                $table->timestamp('received_at')->useCurrent();
                $table->string('visitor_id', 40)->nullable();
                $table->string('session_id', 40)->nullable();
                $table->unsignedBigInteger('user_id')->nullable();
                $table->string('actor_role', 20)->nullable();
                $table->unsignedBigInteger('product_id')->nullable();
                $table->unsignedBigInteger('variant_id')->nullable();
                $table->unsignedBigInteger('listing_id')->nullable();
                $table->string('category', 60)->nullable();
                $table->string('subcategory', 80)->nullable();
                $table->unsignedBigInteger('seller_id')->nullable();
                $table->unsignedBigInteger('broker_id')->nullable();
                $table->unsignedBigInteger('campaign_id')->nullable();
                $table->unsignedBigInteger('banner_id')->nullable();
                $table->string('placement', 30)->nullable();
                $table->string('source', 40)->nullable();
                $table->string('device', 10)->nullable();
                $table->string('term', 80)->nullable();
                $table->unsignedInteger('results')->nullable();
                $table->string('feature', 40)->nullable();
                $table->boolean('is_internal')->default(false);
                $table->json('meta')->nullable();
                $table->index(['name', 'occurred_at'], 'analytics_events_name_time');
                $table->index('occurred_at', 'analytics_events_time');
                $table->index(['visitor_id', 'occurred_at'], 'analytics_events_visitor');
                $table->index(['session_id', 'name'], 'analytics_events_session');
                $table->index(['product_id', 'name', 'occurred_at'], 'analytics_events_product');
                $table->index(['category', 'name', 'occurred_at'], 'analytics_events_category');
            });
        }

        // A browsing session and where it came from. First and last touch are read from here.
        if (! Schema::hasTable('analytics_sessions')) {
            Schema::create('analytics_sessions', function (Blueprint $table): void {
                $table->id();
                $table->string('session_id', 40)->unique('analytics_sessions_sid');
                $table->string('visitor_id', 40);
                $table->unsignedBigInteger('user_id')->nullable();
                $table->timestamp('started_at');
                $table->timestamp('last_seen_at');
                $table->string('source', 40)->default('direct');
                $table->string('medium', 40)->nullable();
                $table->string('campaign', 60)->nullable();
                $table->string('content', 60)->nullable();
                $table->string('term', 60)->nullable();
                $table->string('referrer_host', 80)->nullable();
                $table->string('landing', 80)->nullable();
                $table->string('device', 10)->nullable();
                $table->boolean('is_new_visitor')->default(true);
                $table->boolean('is_internal')->default(false);
                $table->index(['started_at', 'source'], 'analytics_sessions_start_source');
                $table->index(['visitor_id', 'started_at'], 'analytics_sessions_visitor');
            });
        }

        // How each order was reached: written once, after the order commits.
        if (! Schema::hasTable('analytics_attributions')) {
            Schema::create('analytics_attributions', function (Blueprint $table): void {
                $table->id();
                $table->unsignedBigInteger('order_id')->unique('analytics_attr_order');
                $table->string('visitor_id', 40)->nullable();
                $table->string('session_id', 40)->nullable();
                $table->string('first_source', 40)->default('direct');
                $table->string('first_medium', 40)->nullable();
                $table->string('first_campaign', 60)->nullable();
                $table->string('last_source', 40)->default('direct');
                $table->string('last_medium', 40)->nullable();
                $table->string('last_campaign', 60)->nullable();
                $table->string('device', 10)->nullable();
                $table->boolean('is_new_customer')->default(false);
                $table->timestamp('placed_at');
                $table->index(['last_source', 'placed_at'], 'analytics_attr_last');
                $table->index(['first_source', 'placed_at'], 'analytics_attr_first');
            });
        }

        // Event counts per day, by one dimension at a time. Unique counts here are for that single day only.
        if (! Schema::hasTable('analytics_daily')) {
            Schema::create('analytics_daily', function (Blueprint $table): void {
                $table->id();
                $table->date('day');
                $table->string('event', 40);
                $table->string('dim', 16);
                $table->string('dim_key', 80)->default('');
                $table->unsignedInteger('events')->default(0);
                $table->unsignedInteger('visitors')->default(0);
                $table->unique(['day', 'event', 'dim', 'dim_key'], 'analytics_daily_unique');
                $table->index(['dim', 'dim_key', 'day'], 'analytics_daily_dim');
            });
        }

        if (! Schema::hasTable('analytics_insights')) {
            Schema::create('analytics_insights', function (Blueprint $table): void {
                $table->id();
                $table->string('fingerprint', 64)->unique('analytics_insights_fp');
                $table->string('type', 40);
                $table->string('tone', 10)->default('info');
                $table->string('title', 160);
                $table->text('body');
                $table->string('metric', 60);
                $table->string('subject', 120)->nullable();
                $table->date('period_from');
                $table->date('period_to');
                $table->date('compare_from')->nullable();
                $table->date('compare_to')->nullable();
                $table->json('figures');
                $table->unsignedInteger('sample');
                $table->string('action', 255);
                $table->string('module', 30);
                $table->string('status', 12)->default('new');
                $table->unsignedBigInteger('reviewed_by')->nullable();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamp('generated_at');
                $table->index(['status', 'generated_at'], 'analytics_insights_status');
            });
        }

        if (! Schema::hasTable('analytics_marketing_spend')) {
            Schema::create('analytics_marketing_spend', function (Blueprint $table): void {
                $table->id();
                $table->string('source', 40);
                $table->string('campaign', 60)->default('');
                $table->date('spent_on');
                $table->decimal('amount', 14, 2);
                $table->string('currency', 3)->default('UGX');
                $table->string('note', 200)->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamps();
                $table->index(['source', 'spent_on'], 'analytics_spend_source');
            });
        }

        // Processing history and checkpoints: aggregation, insights, backfill, pruning.
        if (! Schema::hasTable('analytics_runs')) {
            Schema::create('analytics_runs', function (Blueprint $table): void {
                $table->id();
                $table->string('kind', 20);
                $table->string('status', 12);
                $table->date('from_day')->nullable();
                $table->date('to_day')->nullable();
                $table->unsignedInteger('rows')->default(0);
                $table->boolean('dry_run')->default(false);
                $table->string('note', 255)->nullable();
                $table->timestamp('started_at');
                $table->timestamp('finished_at')->nullable();
                $table->index(['kind', 'status', 'finished_at'], 'analytics_runs_kind');
            });
        }

        if (! Schema::hasTable('analytics_exports')) {
            Schema::create('analytics_exports', function (Blueprint $table): void {
                $table->id();
                $table->unsignedBigInteger('user_id');
                $table->string('report', 30);
                $table->string('format', 8);
                $table->json('params');
                $table->string('status', 10)->default('queued');
                $table->string('path', 200)->nullable();
                $table->unsignedInteger('rows')->default(0);
                $table->string('error', 200)->nullable();
                $table->timestamp('expires_at')->nullable();
                $table->timestamps();
                $table->index(['user_id', 'created_at'], 'analytics_exports_user');
            });
        }
    }

    public function down(): void
    {
        foreach (['analytics_exports', 'analytics_runs', 'analytics_marketing_spend', 'analytics_insights', 'analytics_daily', 'analytics_attributions', 'analytics_sessions', 'analytics_events'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
