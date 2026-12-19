<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\Payout;
use App\Models\PlatformSetting;
use App\Models\ProductReview;
use App\Models\StoreMessage;
use App\Models\SupportCase;
use App\Models\User;
use App\Seo\ProductSeo;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DynamicPlatformModulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_category_and_slugged_products_appear_on_home_category_and_show(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $product = $seller->products()->create([
            'name' => 'Kampala Cold Brew',
            'category' => 'groceries',
            'price' => '25000.00',
            'status' => ProductStatus::Approved,
        ]);

        // The homepage only shows products with a photo.
        $product->images()->create([
            'path' => 'products/x/a.webp', 'thumbnail_path' => 'products/x/a-thumb.webp',
            'disk' => 'public', 'is_primary' => true, 'position' => 0,
        ]);
        $this->assertNotNull($product->slug);

        $this->get(route('home'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('home')
                ->where('products.0.id', $product->id));

        $this->get(route('categories.show', 'groceries'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/category')
                ->has('products.data', 1)
                ->where('products.data.0.name', 'Kampala Cold Brew'));

        $this->get(route('products.show', $product->slug))
            ->assertRedirect(ProductSeo::path($product));
    }

    public function test_platform_settings_payouts_support_cases_reviews_and_messages_persist(): void
    {
        $superadmin = User::factory()->create(['role' => UserRole::Superadmin]);
        $finance = User::factory()->create(['role' => UserRole::Finance]);
        $support = User::factory()->create(['role' => UserRole::Support]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $customer = User::factory()->create(['role' => UserRole::Customer]);

        $this->actingAs($superadmin)->patch(route('admin.settings.update'), [
            'platform_fee_percent' => 7.5,
            'broker_markup_cap' => 25,
            'payout_schedule' => 'Daily',
            'support_email' => 'help@shopmate.ug',
        ])->assertSessionHasNoErrors();

        $this->assertSame('25', PlatformSetting::getValue('broker_markup_cap'));

        $this->actingAs($seller)->post(route('payouts.store'), [
            'amount' => 150000,
            'method' => 'Airtel Money',
        ])->assertSessionHasErrors('amount');
        $this->assertDatabaseCount('payouts', 0);

        // A request created before payouts were paused cannot be approved.
        $payout = Payout::query()->create([
            'user_id' => $seller->id,
            'amount' => '150000.00',
            'method' => 'Airtel Money',
            'status' => 'pending',
        ]);
        $this->actingAs($finance)->post(route('admin.payouts.approve', $payout))
            ->assertSessionHasErrors('payout');
        $this->assertSame('pending', $payout->fresh()?->status);

        $this->actingAs($finance)->post(route('admin.payouts.hold', $payout))
            ->assertSessionHasNoErrors();
        $this->assertSame('on_hold', $payout->fresh()?->status);

        $this->actingAs($customer)->post(route('support-cases.store'), [
            'subject' => 'Late delivery',
            'message' => 'Order has not arrived.',
            'priority' => 'high',
        ])->assertSessionHasNoErrors();

        $case = SupportCase::query()->firstOrFail();
        $this->actingAs($support)->patch(route('admin.support-cases.update', $case), [
            'status' => 'resolved',
        ])->assertSessionHasNoErrors();
        $this->assertSame('resolved', $case->fresh()?->status);

        $product = $seller->products()->create([
            'name' => 'Shea Soap',
            'category' => 'skincare',
            'price' => '15000.00',
            'status' => ProductStatus::Approved,
        ]);

        Order::query()->create([
            'order_number' => 'SM-DYN1', 'tx_ref' => 'flw-dyn-1', 'buyer_id' => $customer->id, 'seller_id' => $seller->id,
            'product_id' => $product->id, 'product_name' => $product->name, 'quantity' => 1, 'unit_price' => '15000.00',
            'gross_amount' => '15000.00', 'platform_fee_amount' => '750.00', 'broker_earning_amount' => '0.00',
            'seller_net_amount' => '14250.00', 'currency' => 'UGX', 'status' => OrderStatus::Delivered,
            'payment_status' => PaymentStatus::Successful,
        ]);

        $this->actingAs($customer)->post(route('products.reviews.store', $product), [
            'rating' => 5,
            'comment' => 'Great quality!',
        ])->assertSessionHasNoErrors();
        $this->assertSame(1, ProductReview::query()->count());

        $this->actingAs($customer)->post(route('messages.store'), [
            'recipient_id' => $seller->id,
            'body' => 'Do you deliver to Entebbe?',
        ])->assertSessionHasNoErrors();
        $this->assertSame(1, StoreMessage::query()->count());
    }
}
