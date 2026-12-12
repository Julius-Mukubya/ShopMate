<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\User;
use App\Services\BrokerListingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BrokerCentresTest extends TestCase
{
    use RefreshDatabase;

    private User $supplier;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        $this->supplier = User::factory()->create(['role' => UserRole::Seller]);
        $this->product = $this->supplier->products()->create(['name' => 'Laptop', 'category' => 'electronics', 'price' => '100000.00', 'status' => ProductStatus::Approved]);
        $this->product->forceFill(['broker_earning_model' => 'commission', 'broker_earning_percent' => '10.00', 'max_brokers' => 2, 'broker_requires_approval' => true])->save();
        $this->complete($this->product);
    }

    private function broker(): User
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        BrokerApplication::query()->create([
            'broker_id' => $broker->id, 'seller_id' => $this->supplier->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00',
        ]);

        return $broker;
    }

    public function test_a_broker_sees_the_earning_model_potential_earnings_and_open_places_before_choosing(): void
    {
        $broker = $this->broker();
        $this->actingAs($broker)->post(route('broker.listings.store'), ['product_id' => $this->product->id])->assertSessionDoesntHaveErrors();

        $other = $this->broker();
        $this->actingAs($other)->get('/broker/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('availableProducts.0.earningModel', 'commission')
            ->where('availableProducts.0.earningPercent', 10)
            ->where('availableProducts.0.earningPerUnit', 10000)
            ->where('availableProducts.0.positionsLimit', 2)
            ->where('availableProducts.0.positionsOpen', 1)
            ->where('availableProducts.0.requiresApproval', true)
            ->where('availableProducts.0.myListingStatus', null));

        $this->actingAs($broker)->get('/broker/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('listings.0.status', 'awaiting_approval')
            ->where('listings.0.earningModel', 'commission')
            ->where('listings.0.needsAcceptance', false));
    }

    public function test_the_supplier_approves_declines_and_ends_listings_and_only_for_their_own_products(): void
    {
        [$a, $b] = [$this->broker(), $this->broker()];
        $first = app(BrokerListingService::class)->request($a, $this->product, null);
        $second = app(BrokerListingService::class)->request($b, $this->product, null);
        $stranger = User::factory()->create(['role' => UserRole::Seller]);

        $this->actingAs($stranger)->post(route('seller.broker-listings.approve', $first))->assertForbidden();

        $this->actingAs($this->supplier)->post(route('seller.broker-listings.approve', $first))->assertSessionDoesntHaveErrors();
        $this->assertSame(BrokerListingStatus::Active, $first->refresh()->status);
        $this->assertSame(1, $a->notifications()->count());

        $this->actingAs($this->supplier)->post(route('seller.broker-listings.decline', $second))->assertSessionDoesntHaveErrors();
        $this->assertSame(BrokerListingStatus::Ended, $second->refresh()->status);

        $this->actingAs($this->supplier)->post(route('seller.broker-listings.end', $first))->assertSessionDoesntHaveErrors();
        $this->assertSame(BrokerListingStatus::Ended, $first->refresh()->status);
        $this->assertSame(2, app(BrokerListingService::class)->capacity($this->product)['open']);
        $this->assertDatabaseHas('admin_actions', ['action' => 'broker_listing_decided', 'actor_id' => $this->supplier->id]);
    }

    public function test_the_supplier_centre_lists_each_product_with_its_brokers_and_places(): void
    {
        app(BrokerListingService::class)->request($this->broker(), $this->product, null);

        $this->actingAs($this->supplier)->get('/seller/dashboard?view=brokers')->assertInertia(fn (Assert $page) => $page
            ->where('brokerProducts.0.name', 'Laptop')
            ->where('brokerProducts.0.limit', 2)
            ->where('brokerProducts.0.used', 1)
            ->where('brokerProducts.0.open', 1)
            ->where('brokerProducts.0.brokers.0.status', 'awaiting_approval'));
    }

    public function test_the_super_admin_sets_the_limits_and_they_are_audited_and_the_listings_page_flags_full_products(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $service = app(BrokerListingService::class);
        $service->request($this->broker(), $this->product, null);
        $service->request($this->broker(), $this->product, null);

        $this->actingAs($admin)->getJson('/admin/centre/broker-listings')->assertOk()
            ->assertJsonPath('rows.0.name', 'Laptop')->assertJsonPath('rows.0.status', 'full');

        $this->actingAs($admin)->postJson('/admin/centre/settings/broker_default_per_product/change', ['reason' => 'Agreed with the team', 'fields' => ['value' => '50']])->assertStatus(422)->assertJsonValidationErrors('value');
        $this->actingAs($admin)->postJson('/admin/centre/settings/broker_default_per_product/change', ['reason' => 'Agreed with the team', 'fields' => ['value' => '7']])->assertOk();

        $this->assertSame('7', (string) PlatformSetting::getValue('broker_default_per_product'));
        $this->assertSame(7, $service->defaultLimit());
        $this->assertDatabaseHas('admin_actions', ['action' => 'settings_changed', 'actor_id' => $admin->id]);

        $support = User::factory()->create(['role' => UserRole::Support]);
        $this->actingAs($support)->postJson('/admin/centre/settings/broker_default_per_product/change', ['reason' => 'Agreed with the team', 'fields' => ['value' => '9']])->assertForbidden();
    }
}
