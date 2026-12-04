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
use Illuminate\Foundation\Testing\RefreshDatabase;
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

    public function test_approval_enables_broker_capability_without_replacing_the_account_role(): void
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
        ])->assertSessionHasNoErrors();

        $application = BrokerApplication::query()->firstOrFail();

        $this->actingAs($seller)
            ->post(route('seller.brokers.approve', $application))
            ->assertRedirect(route('seller.dashboard', ['view' => 'brokers']));

        $customer->refresh();
        $this->assertSame(UserRole::Customer, $customer->role);
        $this->assertTrue($customer->canBroker());

        $this->actingAs($customer)
            ->get(route('broker.dashboard'))
            ->assertOk();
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
}
