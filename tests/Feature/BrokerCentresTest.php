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
            ->where('availableProducts.0.positionsOpen', 2)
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

    public function test_the_supplier_centre_pages_searches_and_filters_every_product_in_the_database(): void
    {
        $service = app(BrokerListingService::class);
        $service->request($this->broker(), $this->product, null);

        // More products than one page, and more than the old fixed 100.
        for ($i = 1; $i <= 130; $i++) {
            $extra = $this->supplier->products()->create(['name' => "Extra {$i}", 'category' => 'electronics', 'price' => '1000.00', 'status' => ProductStatus::Approved]);
            $extra->forceFill(['broker_earning_model' => 'markup'])->save();
        }

        $get = fn (string $query) => $this->actingAs($this->supplier)->getJson("/seller/centre/broker-products?{$query}")->assertOk();

        $first = $get('')->json();
        $this->assertCount(20, $first['products']);
        $this->assertSame(131, $first['total']);
        $this->assertSame(7, $first['lastPage']);
        // Products with requests to answer come first.
        $this->assertSame('Laptop', $first['products'][0]['name']);
        $this->assertSame('awaiting_approval', $first['products'][0]['brokers'][0]['status']);
        $this->assertSame(0, $first['products'][0]['used']);
        $this->assertSame(['all' => 131, 'waiting' => 1, 'full' => 0, 'over' => 0, 'open' => 131, 'commission' => 1, 'markup' => 130], $first['counts']);

        $last = $get('page=7')->json();
        $this->assertCount(11, $last['products']);
        $this->assertSame([], array_intersect(array_column($first['products'], 'id'), array_column($last['products'], 'id')));

        $this->assertSame(['Extra 77'], array_column($get('search=Extra 77')->json('products'), 'name'));
        $this->assertSame(['Laptop'], array_column($get('filter=waiting')->json('products'), 'name'));
        $this->assertSame(1, $get('filter=commission')->json('total'));

        // Another supplier's catalogue is never shown.
        $other = User::factory()->create(['role' => UserRole::Seller]);
        $this->actingAs($other)->getJson('/seller/centre/broker-products')->assertOk()->assertJsonPath('total', 0);
    }

    public function test_full_and_over_limit_filters_use_each_products_own_limit(): void
    {
        $service = app(BrokerListingService::class);
        $this->product->forceFill(['broker_requires_approval' => false, 'max_brokers' => 2])->save();
        $service->request($this->broker(), $this->product, null);
        $service->request($this->broker(), $this->product, null);
        $this->product->forceFill(['max_brokers' => 1])->save();

        $roomy = $this->supplier->products()->create(['name' => 'Roomy', 'category' => 'electronics', 'price' => '1000.00', 'status' => ProductStatus::Approved]);
        $roomy->forceFill(['broker_earning_model' => 'commission', 'broker_earning_percent' => '5.00'])->save();
        $service->request($this->broker(), $roomy, null);

        $names = fn (string $filter) => array_column($this->actingAs($this->supplier)->getJson("/seller/centre/broker-products?filter={$filter}")->json('products'), 'name');

        $this->assertSame(['Laptop'], $names('over'));
        $this->assertSame([], $names('full'));
        $this->assertSame(['Roomy'], $names('open'));
    }

    public function test_the_super_admin_sets_the_limits_and_they_are_audited_and_the_listings_page_flags_full_products(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $service = app(BrokerListingService::class);
        $service->approve($service->request($this->broker(), $this->product, null));
        $service->approve($service->request($this->broker(), $this->product, null));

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
