<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BrokerStorefrontTest extends TestCase
{
    use RefreshDatabase;

    private User $supplier;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        $this->supplier = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Namanve Supplies']);
        $this->product = $this->complete($this->supplier->products()->create([
            'name' => 'Smart Kettle', 'category' => 'home-living', 'price' => '200000.00', 'status' => ProductStatus::Approved,
        ]));
    }

    private function broker(string $name, ?Product $product = null, float $markup = 10, ?BrokerApplicationStatus $status = null): BrokerListing
    {
        $broker = User::factory()->create(['role' => UserRole::Broker, 'name' => $name]);
        $application = BrokerApplication::query()->firstOrCreate(
            ['broker_id' => $broker->id, 'seller_id' => $this->supplier->id],
            ['status' => $status ?? BrokerApplicationStatus::Approved, 'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00'],
        );
        $product ??= $this->product;

        return BrokerListing::query()->create([
            'broker_id' => $broker->id, 'seller_id' => $this->supplier->id, 'product_id' => $product->id,
            'broker_application_id' => $application->id, 'markup_percent' => (string) $markup,
            'listing_price' => number_format((float) $product->price * (1 + $markup / 100), 2, '.', ''),
            'status' => BrokerListingStatus::Active,
        ]);
    }

    /** @return list<array<string, mixed>> */
    private function cards(string $url = '/products'): array
    {
        return $this->get($url)->viewData('page')['props']['products']['data'];
    }

    public function test_a_broker_offer_is_listed_beside_the_supplier_with_the_brokers_identity_and_price(): void
    {
        $listing = $this->broker('Naalya Home Finds');

        $cards = $this->cards();

        $this->assertCount(2, $cards);
        $this->assertNull($cards[0]['offer']);
        $this->assertSame('Namanve Supplies', $cards[0]['seller']);
        $this->assertEquals(200000, $cards[0]['price']);
        $this->assertSame('Naalya Home Finds', $cards[1]['seller']);
        $this->assertEquals(220000, $cards[1]['price']);
        $this->assertSame($this->product->id, $cards[1]['id']);
        $this->assertSame("/product/{$this->product->id}?brokerListingId={$listing->id}", $cards[1]['offer']['href']);
        $this->assertNotSame($cards[0]['key'], $cards[1]['key']);
        // The product record is shared: no copy was made.
        $this->assertSame(1, Product::query()->count());
    }

    public function test_offers_also_show_on_category_home_and_related_lists(): void
    {
        $this->broker('Naalya Home Finds');

        $this->assertCount(2, $this->get('/category/home-living')->viewData('page')['props']['products']['data']);
        $this->get('/')->assertInertia(fn (Assert $page) => $page->has('products', 2));
    }

    public function test_only_eligible_listings_are_public(): void
    {
        $this->broker('Revoked Broker', status: BrokerApplicationStatus::Revoked);
        $paused = $this->broker('Paused Broker');
        $paused->update(['status' => BrokerListingStatus::Paused]);
        $capped = $this->broker('Over The Cap');
        $capped->update(['listing_price' => '300000.00']);
        $pending = $this->complete($this->supplier->products()->create([
            'name' => 'Draft', 'category' => 'home-living', 'price' => '10000.00', 'status' => ProductStatus::PendingReview,
        ]));
        $this->broker('Pending Product Broker', $pending);
        $suspended = $this->broker('Suspended Broker');
        $suspended->broker->forceFill(['suspended_at' => now()])->save();

        $this->assertCount(1, $this->cards());
        $this->get('/brokers')->assertInertia(fn (Assert $page) => $page->has('brokers.data', 0));

        foreach (['Revoked Broker', 'Paused Broker', 'Over The Cap', 'Suspended Broker'] as $name) {
            $id = User::query()->where('name', $name)->value('id');
            $this->get("/brokers/{$id}")->assertNotFound();
        }
    }

    public function test_repeated_offers_for_one_product_do_not_crowd_the_list_and_every_broker_gets_a_turn(): void
    {
        config(['catalog.broker_offers.per_product' => 1]);
        $this->broker('Broker A');
        $this->broker('Broker B');
        $this->broker('Broker C');

        $this->assertCount(2, $this->cards());

        $seen = [];
        $start = now()->startOfDay();

        foreach ([0, 1, 2] as $day) {
            $this->travelTo($start->copy()->addDays($day));
            $seen[] = $this->cards()[1]['seller'];
        }

        sort($seen);
        $this->assertSame(['Broker A', 'Broker B', 'Broker C'], $seen);

        // The product page still offers every broker.
        $offers = $this->get("/product/{$this->product->id}")->viewData('page')['props']['product']['options'][0]['offers'];
        $this->assertCount(4, $offers);
    }

    public function test_the_storefront_lists_only_that_brokers_products_and_is_searchable(): void
    {
        $listing = $this->broker('Naalya Home Finds');
        $other = $this->complete($this->supplier->products()->create([
            'name' => 'Cookware set', 'category' => 'home-living', 'price' => '50000.00', 'status' => ProductStatus::Approved,
        ]));
        BrokerListing::query()->create([
            'broker_id' => $listing->broker_id, 'seller_id' => $this->supplier->id, 'product_id' => $other->id,
            'broker_application_id' => $listing->broker_application_id, 'markup_percent' => '10.00',
            'listing_price' => '55000.00', 'status' => BrokerListingStatus::Active,
        ]);
        $this->broker('Someone Else');

        $this->get("/brokers/{$listing->broker_id}")->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('marketplace/broker-storefront')
            ->where('broker.name', 'Naalya Home Finds')
            ->has('products.data', 2)
            ->where('products.data.0.seller', 'Naalya Home Finds'));

        $this->get("/brokers/{$listing->broker_id}?search=cookware")
            ->assertInertia(fn (Assert $page) => $page->has('products.data', 1)->where('products.data.0.name', 'Cookware set'));

        $this->get('/brokers?search=naalya')->assertInertia(fn (Assert $page) => $page
            ->has('brokers.data', 1)->where('brokers.data.0.name', 'Naalya Home Finds')->where('brokers.data.0.listingsCount', 2));

        $this->getJson('/search/suggestions?q=naalya')->assertJsonPath('brokers.0.name', 'Naalya Home Finds')->assertJsonPath('brokerTotal', 1);
    }

    public function test_a_shared_link_keeps_the_brokers_offer_only_while_it_can_be_bought(): void
    {
        $listing = $this->broker('Naalya Home Finds');
        $url = "/product/{$this->product->id}?brokerListingId={$listing->id}";

        $this->get($url)->assertInertia(fn (Assert $page) => $page->where('selectedListingId', $listing->id));

        $listing->update(['status' => BrokerListingStatus::Paused]);

        $this->get($url)->assertInertia(fn (Assert $page) => $page->where('selectedListingId', null));
    }

    public function test_buying_through_a_broker_card_keeps_the_broker_in_the_cart_at_the_brokers_price(): void
    {
        $listing = $this->broker('Naalya Home Finds');
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        $this->actingAs($buyer)->post('/cart', [
            'product_id' => $this->product->id, 'broker_listing_id' => $listing->id, 'quantity' => 1,
        ])->assertSessionHasNoErrors();

        $this->actingAs($buyer)->get('/cart')->assertInertia(fn (Assert $page) => $page
            ->where('items.0.brokerListingId', $listing->id)
            ->where('items.0.brokerName', 'Naalya Home Finds')
            ->where('items.0.unitPrice', 220000));
    }
}
