<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Payout;
use App\Models\PlatformSetting;
use App\Models\ProductReview;
use App\Models\StoreMessage;
use App\Models\SupportCase;
use App\Models\User;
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

        $this->assertNotNull($product->slug);

        $this->get(route('home', ['category' => 'groceries']))
            ->assertInertia(fn (Assert $page) => $page
                ->component('home')
                ->where('products.0.slug', $product->slug));

        $this->get(route('categories.show', 'groceries'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/category')
                ->has('dbProducts', 1)
                ->where('dbProducts.0.name', 'Kampala Cold Brew'));

        $this->get(route('products.show', $product->slug))
            ->assertInertia(fn (Assert $page) => $page
                ->component('product/show')
                ->where('product.name', 'Kampala Cold Brew'));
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
        ])->assertSessionHasNoErrors();

        $payout = Payout::query()->firstOrFail();
        $this->actingAs($finance)->post(route('admin.payouts.approve', $payout))
            ->assertSessionHasNoErrors();
        $this->assertSame('approved', $payout->fresh()?->status);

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
