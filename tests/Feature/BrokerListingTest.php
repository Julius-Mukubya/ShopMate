<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BrokerListingTest extends TestCase
{
    use RefreshDatabase;

    public function test_commission_only_partnership_rejects_markup_and_computes_price(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        BrokerApplication::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $seller->id,
            'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Commission,
            'commission_rate' => '15.00',
            'max_markup_percent' => '0.00',
        ]);

        $product = $seller->products()->create([
            'name' => 'Shea Body Butter',
            'price' => '50000.00',
            'status' => ProductStatus::Approved,
        ]);

        $this->actingAs($broker)->post(route('broker.listings.store'), [
            'product_id' => $product->id,
            'markup_percent' => 10,
        ])->assertSessionHasErrors('markup_percent');

        $this->actingAs($broker)->post(route('broker.listings.store'), [
            'product_id' => $product->id,
            'markup_percent' => 0,
        ])->assertSessionHasNoErrors();

        $listing = BrokerListing::query()->firstOrFail();
        $this->assertSame('50000.00', $listing->listing_price);
    }

    public function test_markup_partnership_enforces_cap_and_computes_listing_price(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        BrokerApplication::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $seller->id,
            'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup,
            'commission_rate' => '0.00',
            'max_markup_percent' => '15.00',
        ]);

        $product = $seller->products()->create([
            'name' => 'Smart Kettle',
            'price' => '200000.00',
            'status' => ProductStatus::Approved,
        ]);

        // Above seller cap (15%)
        $this->actingAs($broker)->post(route('broker.listings.store'), [
            'product_id' => $product->id,
            'markup_percent' => 18,
        ])->assertSessionHasErrors('markup_percent');

        // Within cap (12%)
        $this->actingAs($broker)->post(route('broker.listings.store'), [
            'product_id' => $product->id,
            'markup_percent' => 12,
        ])->assertSessionHasNoErrors();

        $listing = BrokerListing::query()->firstOrFail();
        $this->assertSame('224000.00', $listing->listing_price);
    }
}
