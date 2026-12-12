<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // One payment for a whole cart: each product line is still its own order.
        if (! Schema::hasTable('payment_groups')) {
            Schema::create('payment_groups', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('buyer_id')->constrained('users')->restrictOnDelete();
                $table->string('tx_ref', 100)->unique();
                $table->string('idempotency_key', 64)->nullable();
                $table->string('fingerprint', 64);
                $table->decimal('amount', 12, 2);
                $table->string('currency', 3);
                $table->string('status', 20)->default('pending');
                $table->text('payment_link')->nullable();
                $table->string('flw_transaction_id', 100)->nullable();
                $table->timestamp('paid_at')->nullable();
                $table->timestamps();
                $table->unique(['buyer_id', 'idempotency_key'], 'payment_groups_buyer_key_unique');
                $table->index(['buyer_id', 'status', 'fingerprint'], 'payment_groups_buyer_lookup');
            });
        }

        if (! Schema::hasColumn('orders', 'payment_group_id')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->foreignId('payment_group_id')->nullable()->after('cart_item_id')->constrained('payment_groups')->restrictOnDelete();
            });
        }

        if (! Schema::hasColumn('payment_attempts', 'payment_group_id')) {
            Schema::table('payment_attempts', function (Blueprint $table): void {
                $table->foreignId('payment_group_id')->nullable()->after('order_id')->constrained('payment_groups')->restrictOnDelete();
            });
        }

        // Which products a visitor looked at, once a day each: the only data behind "Customers also viewed".
        if (! Schema::hasTable('product_views')) {
            Schema::create('product_views', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('product_id')->constrained()->cascadeOnDelete();
                $table->string('viewer_key', 64);
                $table->date('viewed_on');
                $table->unique(['product_id', 'viewer_key', 'viewed_on'], 'product_views_once_a_day');
                $table->index(['viewer_key', 'viewed_on'], 'product_views_viewer_day');
                $table->index('viewed_on', 'product_views_day');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('product_views');

        if (Schema::hasColumn('payment_attempts', 'payment_group_id')) {
            Schema::table('payment_attempts', function (Blueprint $table): void {
                $table->dropConstrainedForeignId('payment_group_id');
            });
        }

        if (Schema::hasColumn('orders', 'payment_group_id')) {
            Schema::table('orders', function (Blueprint $table): void {
                $table->dropConstrainedForeignId('payment_group_id');
            });
        }

        Schema::dropIfExists('payment_groups');
    }
};
