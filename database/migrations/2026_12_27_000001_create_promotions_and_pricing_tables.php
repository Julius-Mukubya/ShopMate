<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('coupons')) {
            Schema::create('coupons', function (Blueprint $table): void {
                $table->id();
                $table->string('code', 40)->unique();
                $table->string('type', 20)->default('percentage'); // percentage | fixed
                $table->unsignedInteger('value');
                $table->unsignedInteger('min_order_amount')->nullable();
                $table->unsignedInteger('max_uses')->nullable();
                $table->unsignedInteger('uses_count')->default(0);
                $table->timestamp('starts_at')->nullable();
                $table->timestamp('expires_at')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('coupon_redemptions')) {
            Schema::create('coupon_redemptions', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('coupon_id')->constrained('coupons')->restrictOnDelete();
                $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
                $table->foreignId('order_id')->nullable()->constrained('orders')->restrictOnDelete();
                $table->unsignedInteger('discount_amount');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('gift_cards')) {
            Schema::create('gift_cards', function (Blueprint $table): void {
                $table->id();
                $table->string('code', 40)->unique();
                $table->unsignedInteger('initial_balance');
                $table->unsignedInteger('remaining_balance');
                $table->foreignId('issued_to_user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('expires_at')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('tax_rates')) {
            Schema::create('tax_rates', function (Blueprint $table): void {
                $table->id();
                $table->string('name', 80);
                $table->string('category', 60)->nullable();
                $table->string('region', 60)->nullable();
                $table->decimal('rate_percent', 5, 2);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('currencies')) {
            Schema::create('currencies', function (Blueprint $table): void {
                $table->id();
                $table->string('code', 3)->unique();
                $table->string('symbol', 8);
                $table->decimal('exchange_rate', 12, 6)->default(1.0);
                $table->boolean('is_default')->default(false);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('currencies');
        Schema::dropIfExists('tax_rates');
        Schema::dropIfExists('gift_cards');
        Schema::dropIfExists('coupon_redemptions');
        Schema::dropIfExists('coupons');
    }
};
