<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\BrokerProfile;
use App\Models\BrokerReview;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Seo\ProductSeo;
use App\Services\BrokerPricingService;
use App\Support\Marketplace\OfferRanking;
use Illuminate\Database\Query\Builder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BrokerStorefrontTest extends TestCase
{
    use RefreshDatabase;

    private User $supplier;

    private Product $product;

    private int $orders = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->supplier = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Namanve Supplies']);
        $this->product = $this->product('Smart Kettle', '200000.00');
    }

    private function product(string $name, string $price, string $category = 'home-living'): Product
    {
        return $this->complete($this->supplier->products()->create([
            'name' => $name, 'category' => $category, 'price' => $price, 'status' => ProductStatus::Approved,
        ]));
    }

    private function broker(string $name, ?Product $product = null, float $markup = 10, ?BrokerApplicationStatus $status = null): BrokerListing
    {
        $broker = User::factory()->create(['role' => UserRole::Broker, 'name' => $name]);
        BrokerProfile::forBroker($broker);
        $application = BrokerApplication::query()->firstOrCreate(
            ['broker_id' => $broker->id, 'seller_id' => $this->supplier->id],
            ['status' => $status ?? BrokerApplicationStatus::Approved, 'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00'],
        );

        return $this->list($broker, $application, $product ?? $this->product, $markup);
    }

    private function list(User $broker, BrokerApplication $application, Product $product, float $markup = 10): BrokerListing
    {
        return BrokerListing::query()->create([
            'broker_id' => $broker->id, 'seller_id' => $this->supplier->id, 'product_id' => $product->id,
            'broker_application_id' => $application->id, 'markup_percent' => (string) $markup,
            'listing_price' => number_format((float) $product->price * (1 + $markup / 100), 2, '.', ''),
            'status' => BrokerListingStatus::Active,
        ]);
    }

    /** Puts the brokers' listings before the supplier's, to prove ranking is swappable. */
    private function brokersFirst(): void
    {
        $this->app->bind('test.ranking', fn () => new class implements OfferRanking
        {
            public function apply(Builder $listings): void
            {
                $listings->orderByRaw('listing_id IS NULL')->orderBy('seed');
            }
        });
        config(['catalog.offers.ranking' => 'test.ranking']);
    }

    /** @return list<array<string, mixed>> */
    private function cards(string $url = '/products'): array
    {
        return $this->get($url)->viewData('page')['props']['products']['data'];
    }

    private function shopUrl(BrokerListing $listing): string
    {
        return BrokerProfile::forBroker($listing->broker)->url();
    }

    private function deliveredOrder(User $buyer, BrokerListing $listing): Order
    {
        $this->orders++;

        return Order::query()->create([
            'order_number' => 'SM-BS'.$this->orders, 'tx_ref' => 'flw-bs-'.$this->orders,
            'buyer_id' => $buyer->id, 'seller_id' => $this->supplier->id, 'broker_id' => $listing->broker_id,
            'product_id' => $listing->product_id, 'broker_listing_id' => $listing->id, 'quantity' => 1,
            'unit_price' => '220000.00', 'gross_amount' => '220000.00', 'platform_fee_amount' => '2500.00',
            'broker_earning_amount' => '20000.00', 'seller_net_amount' => '197500.00', 'currency' => 'UGX',
            'status' => OrderStatus::Delivered, 'payment_status' => PaymentStatus::Successful,
        ]);
    }

    public function test_every_trader_has_their_own_card_for_one_stored_product(): void
    {
        $this->broker('Naalya Home Finds');
        $this->broker('Kireka Traders');
        $this->product('Cookware set', '50000.00');

        // Kettle: supplier + two brokers; cookware: supplier. Four listings, two products.
        $cards = $this->cards();
        $this->assertCount(4, $cards);
        $this->assertCount(4, array_unique(array_column($cards, 'key')));
        $this->assertEqualsCanonicalizing(['Namanve Supplies', 'Namanve Supplies', 'Naalya Home Finds', 'Kireka Traders'], array_column($cards, 'seller'));
        $this->assertSame(2, Product::query()->count());
        $this->get('/products')->assertInertia(fn (Assert $page) => $page->where('products.total', 4));
    }

    public function test_pages_and_totals_count_listings_and_never_repeat_one(): void
    {
        config(['catalog.per_page' => 3]);
        $this->broker('Naalya Home Finds');
        $this->broker('Kireka Traders');
        $this->product('Cookware set', '50000.00');
        $this->product('Silk scarf', '30000.00');

        $first = $this->cards();
        $second = $this->cards('/products?page=2');

        $this->assertCount(3, $first);
        $this->assertCount(2, $second);
        $this->assertCount(5, array_unique([...array_column($first, 'key'), ...array_column($second, 'key')]));
        $this->get('/products')->assertInertia(fn (Assert $page) => $page->where('products.total', 5)->where('products.last_page', 2));
    }

    public function test_nobody_has_a_permanent_place_and_brokers_show_their_shop_identity_and_price(): void
    {
        $this->broker('Naalya Home Finds');
        $leaders = [];
        $start = now()->startOfDay();

        // A month of days: which of two offers leads on a given day depends on the ids.
        foreach (range(0, 29) as $day) {
            $this->travelTo($start->copy()->addDays($day));
            $cards = $this->cards();
            $leaders[] = $cards[0]['seller'];
            $broker = collect($cards)->firstWhere('seller', 'Naalya Home Finds');

            $this->assertEquals(220000, $broker['price']);
            $this->assertSame($this->product->id, $broker['id']);
            $this->assertStringStartsWith(ProductSeo::path($this->product).'?brokerListingId=', $broker['offer']['href']);
            $this->assertSame('Namanve Supplies', $broker['offer']['supplier']);
        }

        // Both appear first on some day of the month.
        $this->assertEqualsCanonicalizing(['Namanve Supplies', 'Naalya Home Finds'], array_values(array_unique($leaders)));
    }

    public function test_the_ranking_can_be_replaced_without_touching_the_pages(): void
    {
        $this->broker('Naalya Home Finds');
        $this->brokersFirst();

        $this->assertSame('Naalya Home Finds', $this->cards()[0]['seller']);
        $this->assertSame('Naalya Home Finds', $this->cards('/category/home-living')[0]['seller']);
    }

    public function test_an_ineligible_listing_is_never_shown_however_it_ranks(): void
    {
        $this->brokersFirst();
        $this->broker('Revoked Broker', status: BrokerApplicationStatus::Revoked);
        $this->broker('Paused Broker')->update(['status' => BrokerListingStatus::Paused]);
        $this->broker('Over The Cap')->update(['listing_price' => '300000.00']);
        $this->broker('Suspended Broker')->broker->forceFill(['suspended_at' => now()])->save();

        $cards = $this->cards();
        $this->assertCount(1, $cards);
        $this->assertSame('Namanve Supplies', $cards[0]['seller']);
    }

    public function test_sorting_by_price_orders_listings_by_what_each_trader_asks(): void
    {
        $this->broker('Naalya Home Finds', markup: 5);
        $this->broker('Kireka Traders', markup: 10);

        $this->assertSame([200000.0, 210000.0, 220000.0], array_map('floatval', array_column($this->cards('/products?sort=price-asc'), 'price')));
        $this->assertSame([220000.0, 210000.0, 200000.0], array_map('floatval', array_column($this->cards('/products?sort=price-desc'), 'price')));
    }

    public function test_the_sql_rule_for_sellable_listings_matches_the_buying_rule(): void
    {
        $pricing = app(BrokerPricingService::class);
        $this->broker('Fine');
        $this->broker('Revoked', status: BrokerApplicationStatus::Revoked);
        $this->broker('Paused')->update(['status' => BrokerListingStatus::Paused]);
        $this->broker('Over')->update(['listing_price' => '240000.00']);
        $this->broker('Under')->update(['listing_price' => '150000.00']);
        $this->broker('Edge', markup: 15);
        $this->broker('Suspended')->broker->forceFill(['suspended_at' => now()])->save();
        $this->broker('Commission only')->application->update(['pricing_model' => BrokerPricingModel::Commission]);
        $hidden = $this->product('Not for resale', '80000.00');
        $hidden->update(['is_resellable' => false]);
        $this->broker('Not resellable', $hidden);
        $this->broker('Seller cap lower', markup: 12)->application->update(['max_markup_percent' => '10.00']);

        $expected = BrokerListing::query()->with(['product', 'broker', 'application'])->get()
            ->filter(fn (BrokerListing $listing): bool => $pricing->isListingSellable($listing, $listing->product))
            ->pluck('id')->sort()->values()->all();
        $found = BrokerListing::query()->sellable()->pluck('id')->sort()->values()->all();

        // Fine and Edge can be bought; a check that finds nothing would prove nothing.
        $this->assertCount(2, $expected);
        $this->assertSame($expected, $found);
    }

    public function test_a_broker_is_found_by_shop_address_and_old_id_links_still_work(): void
    {
        $listing = $this->broker('Naalya Home Finds');
        $profile = BrokerProfile::forBroker($listing->broker);

        $this->assertSame('naalya-home-finds', $profile->slug);
        $this->get("/brokers/{$profile->slug}")->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('marketplace/broker-storefront')->where('shop.name', 'Naalya Home Finds')
            ->has('products.data', 1)->where('products.data.0.seller', 'Naalya Home Finds'));

        $this->get("/brokers/{$listing->broker_id}?search=x")->assertRedirect("/brokers/{$profile->slug}?search=x")->assertStatus(301);
    }

    public function test_an_approved_broker_keeps_a_storefront_with_nothing_on_sale(): void
    {
        $listing = $this->broker('Quiet Broker');
        $listing->update(['status' => BrokerListingStatus::Paused]);

        $this->get($this->shopUrl($listing))->assertOk()->assertInertia(fn (Assert $page) => $page->has('products.data', 0));
        $this->get('/brokers?search=quiet')->assertInertia(fn (Assert $page) => $page
            ->has('brokers.data', 1)->where('brokers.data.0.listingsCount', 0));

        $listing->broker->forceFill(['suspended_at' => now()])->save();
        $this->get($this->shopUrl($listing))->assertNotFound();
    }

    public function test_storefront_search_and_category_filter_and_paging_are_done_by_the_database(): void
    {
        config(['catalog.per_page' => 2]);
        $listing = $this->broker('Naalya Home Finds');

        foreach (['Cookware set' => 'home-living', 'Silk scarf' => 'fashion', 'Cotton dress' => 'fashion'] as $name => $category) {
            $this->list($listing->broker, $listing->application, $this->product($name, '50000.00', $category));
        }

        $url = $this->shopUrl($listing);

        $this->get($url)->assertInertia(fn (Assert $page) => $page
            ->has('products.data', 2)->where('products.total', 4)->where('products.last_page', 2)
            ->has('categories', 2));
        $this->get("{$url}?category=fashion")->assertInertia(fn (Assert $page) => $page->where('products.total', 2));
        $this->get("{$url}?search=scarf")->assertInertia(fn (Assert $page) => $page
            ->has('products.data', 1)->where('products.data.0.name', 'Silk scarf'));
    }

    public function test_the_directory_searches_and_pages_in_the_database(): void
    {
        config(['catalog.per_page' => 5]);

        foreach (range(1, 12) as $n) {
            $this->broker("Shop {$n}");
        }

        $this->get('/brokers')->assertInertia(fn (Assert $page) => $page->has('brokers.data', 5)->where('brokers.total', 12));
        $this->get('/brokers?search=shop 12')->assertInertia(fn (Assert $page) => $page->has('brokers.data', 1));
        $this->getJson('/search/suggestions?q=shop 1')->assertJsonPath('brokerTotal', 4);
    }

    public function test_a_broker_sets_the_shop_name_description_and_pictures_and_the_address_stays(): void
    {
        $listing = $this->broker('Naalya Home Finds');
        $broker = $listing->broker;
        $slug = BrokerProfile::forBroker($broker)->slug;

        $this->actingAs($broker)->post('/broker/shop', [
            'shop_name' => 'Naalya Home & Living',
            'description' => 'Everyday things for the home.',
            'logo' => UploadedFile::fake()->image('logo.png', 400, 400),
            'cover' => UploadedFile::fake()->image('cover.jpg', 1600, 500),
        ])->assertSessionHasNoErrors();

        $profile = BrokerProfile::forBroker($broker);
        $this->assertSame($slug, $profile->slug);
        $this->assertSame('Naalya Home & Living', $profile->display_name);
        Storage::disk('public')->assertExists((string) $profile->logo_path);
        $oldLogo = (string) $profile->logo_path;

        $this->actingAs($broker)->post('/broker/shop', [
            'shop_name' => 'Naalya Home & Living',
            'logo' => UploadedFile::fake()->image('new.png', 400, 400),
            'remove_cover' => '1',
        ])->assertSessionHasNoErrors();

        Storage::disk('public')->assertMissing($oldLogo);
        $this->assertNull($profile->fresh()->cover_path);
        $this->get("/brokers/{$slug}")->assertInertia(fn (Assert $page) => $page
            ->where('shop.name', 'Naalya Home & Living')->has('shop.logo')->where('shop.cover', null));

        $this->actingAs($broker)->post('/broker/shop', ['shop_name' => 'x'])->assertSessionHasErrors('shop_name');
        $this->actingAs(User::factory()->create(['role' => UserRole::Customer]))->post('/broker/shop', ['shop_name' => 'Nope shop'])->assertForbidden();
    }

    public function test_the_broker_centre_gets_the_shop_to_edit(): void
    {
        $listing = $this->broker('Naalya Home Finds');

        $this->actingAs($listing->broker)->get('/broker/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('shop.name', 'Naalya Home Finds')
            ->where('shop.url', '/brokers/naalya-home-finds')
            ->where('shop.logo', null));
    }

    public function test_only_customers_with_a_delivered_order_through_the_broker_can_review_once(): void
    {
        $listing = $this->broker('Naalya Home Finds');
        $url = $this->shopUrl($listing);
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $stranger = User::factory()->create(['role' => UserRole::Customer]);

        $this->actingAs($stranger)->post("{$url}/reviews", ['rating' => 5])->assertSessionHasErrors('rating');

        $order = $this->deliveredOrder($buyer, $listing);
        $this->actingAs($buyer)->get($url)->assertInertia(fn (Assert $page) => $page->where('reviewableOrderId', $order->id));
        $this->actingAs($buyer)->post("{$url}/reviews", ['rating' => 4, 'comment' => 'Arrived well packed.'])->assertSessionHasNoErrors();
        $this->actingAs($buyer)->post("{$url}/reviews", ['rating' => 1])->assertSessionHasErrors('rating');
        $this->actingAs($buyer)->post("{$url}/reviews", ['rating' => 9])->assertSessionHasErrors('rating');

        $this->assertSame(1, BrokerReview::query()->count());
        $this->assertSame($url, $listing->broker->notifications()->where('data->kind', 'reviews')->firstOrFail()->data['url'], 'The notice opens the shop page, where the review is shown.');
        $this->get($url)->assertInertia(fn (Assert $page) => $page
            ->where('shop.rating', 4)->where('shop.reviewCount', 1)->has('reviews', 1)->where('reviews.0.comment', 'Arrived well packed.'));
        $this->get('/brokers')->assertInertia(fn (Assert $page) => $page->where('brokers.data.0.rating', 4));
    }

    public function test_a_trader_page_shows_only_that_trader_and_an_unavailable_listing_is_reported_not_swapped(): void
    {
        $listing = $this->broker('Naalya Home Finds');
        $this->broker('Kireka Traders', markup: 5);
        $url = ProductSeo::path($this->product)."?brokerListingId={$listing->id}";

        $this->get($url)->assertInertia(fn (Assert $page) => $page
            ->where('selectedListingId', $listing->id)
            ->where('listingUnavailable', false)
            ->has('product.options.0.offers', 1)
            ->where('product.options.0.offers.0.seller', 'Naalya Home Finds')
            ->where('product.options.0.offers.0.price', 220000)
            ->where('product.options.0.offers.0.brokerListingId', $listing->id)
            ->where('product.options.0.offers.0.shopHref', '/brokers/naalya-home-finds'));

        // The supplier's own page shows the supplier alone.
        $this->get(ProductSeo::path($this->product))->assertInertia(fn (Assert $page) => $page
            ->where('selectedListingId', null)
            ->has('product.options.0.offers', 1)
            ->where('product.options.0.offers.0.seller', 'Namanve Supplies')
            ->where('product.options.0.offers.0.price', 200000));

        $listing->update(['status' => BrokerListingStatus::Paused]);

        $this->get($url)->assertInertia(fn (Assert $page) => $page
            ->where('selectedListingId', null)
            ->where('listingUnavailable', true)
            ->has('product.options.0.offers', 1));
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
