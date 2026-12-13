<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\SellerProfile;
use App\Models\User;
use App\Support\Catalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BrokerApplicationTest extends TestCase
{
    use RefreshDatabase;

    public function test_broker_cannot_apply_to_seller_not_accepting_brokers(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        SellerProfile::query()->create([
            'user_id' => $seller->id,
            'business_name' => 'Closed Store',
            'is_accepting_brokers' => false,
            'broker_pricing_model' => BrokerPricingModel::Commission,
        ]);

        $response = $this->actingAs($broker)->post(route('broker.applications.store'), [
            'seller_id' => $seller->id,
            'pitch_note' => 'I can bring B2B buyers.',
        ]);

        $response->assertSessionHasErrors('seller_id');
        $this->assertDatabaseCount('broker_applications', 0);
    }

    public function test_seller_can_opt_in_approve_and_revoke_broker_application(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $otherSeller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        $this->actingAs($seller)->patch(route('seller.broker-settings.update'), [
            'business_name' => 'Kampala Scents',
            'is_accepting_brokers' => true,
            'broker_pricing_model' => BrokerPricingModel::Markup->value,
            'max_markup_percent' => 15,
            'min_order_value' => 100000,
        ])->assertRedirect(route('seller.dashboard', ['view' => 'brokers']));

        $this->actingAs($broker)->post(route('broker.applications.store'), [
            'seller_id' => $seller->id,
            'pitch_note' => 'Wholesale network in Entebbe.',
        ])->assertSessionHasNoErrors();

        $application = BrokerApplication::query()->firstOrFail();
        $this->assertSame(BrokerApplicationStatus::Pending, $application->status);

        // Another seller cannot approve someone else's application
        $this->actingAs($otherSeller)
            ->post(route('seller.brokers.approve', $application))
            ->assertForbidden();

        // Owner seller approves
        $this->actingAs($seller)
            ->post(route('seller.brokers.approve', $application))
            ->assertRedirect(route('seller.dashboard', ['view' => 'brokers']));

        $application->refresh();
        $this->assertSame(BrokerApplicationStatus::Approved, $application->status);
        $this->assertSame(BrokerPricingModel::Markup, $application->pricing_model);
        $this->assertNull($application->commission_rate);
        $this->assertSame('15.00', $application->max_markup_percent);

        // Broker creates an active listing
        $product = $seller->products()->create([
            'name' => 'Oud Reserve',
            'price' => '100000.00',
            'status' => ProductStatus::Approved,
        ]);

        $this->actingAs($broker)->post(route('broker.listings.store'), [
            'product_id' => $product->id,
            'markup_percent' => 10,
        ])->assertSessionHasNoErrors();

        $listing = BrokerListing::query()->firstOrFail();
        $this->assertSame(BrokerListingStatus::Active, $listing->status);

        // Revoking partnership suspends active listings
        $this->actingAs($seller)
            ->post(route('seller.brokers.revoke', $application))
            ->assertRedirect(route('seller.dashboard', ['view' => 'brokers']));

        $application->refresh();
        $listing->refresh();
        $this->assertSame(BrokerApplicationStatus::Revoked, $application->status);
        $this->assertSame(BrokerListingStatus::Suspended, $listing->status);
    }

    public function test_non_broker_cannot_access_broker_dashboard(): void
    {
        $customer = User::factory()->create(['role' => UserRole::Customer]);

        $this->actingAs($customer)
            ->get(route('broker.dashboard'))
            ->assertForbidden();
    }

    public function test_a_customer_cannot_apply_to_a_supplier_until_an_administrator_has_made_them_a_broker(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $customer = User::factory()->create(['role' => UserRole::Customer]);

        SellerProfile::query()->create([
            'user_id' => $seller->id,
            'business_name' => 'Open Supplier',
            'is_accepting_brokers' => true,
            'broker_pricing_model' => BrokerPricingModel::Commission,
            'default_commission_rate' => 10,
        ]);

        $this->actingAs($customer)->post(route('broker.applications.store'), [
            'seller_id' => $seller->id,
            'pitch_note' => 'I want to broker your products.',
        ])->assertForbidden();

        $this->assertDatabaseCount('broker_applications', 0);
        $this->assertSame(UserRole::Customer, $customer->fresh()->role);
        $this->actingAs($customer)->get(route('broker.dashboard'))->assertForbidden();
    }

    public function test_broker_dashboard_suggests_shops_open_to_brokers(): void
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        foreach (['Open Store' => true, 'Closed Store' => false] as $name => $open) {
            $seller = User::factory()->create(['role' => UserRole::Seller]);
            SellerProfile::query()->create([
                'user_id' => $seller->id,
                'business_name' => $name,
                'is_accepting_brokers' => $open,
                'broker_pricing_model' => BrokerPricingModel::Commission,
            ]);
            $seller->products()->create(['name' => "{$name} item", 'price' => '10000.00', 'status' => ProductStatus::Approved]);
        }

        $this->actingAs($broker)
            ->get(route('broker.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('broker/dashboard')
                ->has('discoverShops', 1)
                ->where('discoverShops.0.name', 'Open Store'));
    }

    public function test_broker_dashboard_shows_only_real_requests_and_orders(): void
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        // A fresh account has nothing: no sample orders, requests or suppliers.
        $this->actingAs($broker)->get(route('broker.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('requests', 0)
                ->has('orders', 0)
                ->has('listings', 0)
                ->has('availableProducts', 0));

        Storage::fake('public');
        config(['catalog.images.disk' => 'public']);
        $category = Catalog::categories()[0];

        $this->actingAs($buyer)->post(route('requests.store'), [
            'title' => 'Two desk lamps',
            'category' => $category['id'],
            'subcategory' => $category['subcategories'][0],
            'photos' => [UploadedFile::fake()->image('lamp.jpg', 600, 600)],
            'description' => 'Rechargeable please.',
            'quantity' => 2,
            'budget_min' => 40000,
            'budget_max' => 90000,
        ])->assertSessionHasNoErrors();

        // The broker sees it once they work with a supplier who sells in that category.
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        $supplier->products()->create(['name' => 'Lamp', 'price' => '10000.00', 'category' => $category['id'], 'status' => ProductStatus::Approved]);
        BrokerApplication::query()->create(['broker_id' => $broker->id, 'seller_id' => $supplier->id, 'status' => BrokerApplicationStatus::Approved]);

        $this->actingAs($broker)->get(route('broker.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('requests', 1)
                ->where('requests.0.title', 'Two desk lamps')
                ->where('requests.0.quantity', 2));
    }
}
