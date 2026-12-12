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
use App\Models\Order;
use App\Models\Product;
use App\Models\StockReservation;
use App\Models\User;
use App\Services\BusinessRoleService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BrokerShopProfileTest extends TestCase
{
    use RefreshDatabase;

    private User $supplier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->supplier = User::factory()->create(['role' => UserRole::Seller]);
    }

    private function product(string $name, ?int $stock = null): Product
    {
        $product = $this->supplier->products()->create([
            'name' => $name, 'category' => 'home-living', 'price' => '50000.00', 'status' => ProductStatus::Approved,
        ]);
        $product->forceFill(['stock_quantity' => $stock])->save();

        return $this->complete($product);
    }

    private function list(User $broker, Product $product): BrokerListing
    {
        $application = BrokerApplication::query()->firstOrCreate(
            ['broker_id' => $broker->id, 'seller_id' => $this->supplier->id],
            ['status' => BrokerApplicationStatus::Approved, 'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00'],
        );

        return BrokerListing::query()->create([
            'broker_id' => $broker->id, 'seller_id' => $this->supplier->id, 'product_id' => $product->id,
            'broker_application_id' => $application->id, 'markup_percent' => '10.00', 'listing_price' => '55000.00',
            'status' => BrokerListingStatus::Active,
        ]);
    }

    public function test_every_way_of_becoming_a_broker_creates_the_shop(): void
    {
        $created = User::factory()->create(['role' => UserRole::Broker, 'name' => 'Seeded Broker']);
        $this->assertSame('seeded-broker', $created->brokerProfile()->first()?->slug);

        $console = User::factory()->create(['role' => UserRole::Customer, 'name' => 'Console Broker']);
        $this->assertNull($console->brokerProfile()->first());
        app(BusinessRoleService::class)->grantBrokerFromConsole($console);
        $this->assertSame('console-broker', $console->brokerProfile()->first()?->slug);

        $allowed = User::factory()->create(['role' => UserRole::Customer, 'name' => 'Allowed Broker']);
        $allowed->forceFill(['can_broker' => true])->save();
        $this->assertNotNull($allowed->brokerProfile()->first());

        $customer = User::factory()->create(['role' => UserRole::Customer]);
        $this->assertNull($customer->brokerProfile()->first());
    }

    public function test_an_existing_shop_is_never_replaced_when_the_account_changes(): void
    {
        $broker = User::factory()->create(['role' => UserRole::Broker, 'name' => 'Old Name']);
        $broker->brokerProfile()->first()->forceFill(['display_name' => 'Chosen Shop', 'bio' => 'Mine', 'logo_path' => 'brokers/logo.webp'])->save();

        $broker->forceFill(['name' => 'Another Name', 'role' => UserRole::Customer, 'can_broker' => true])->save();
        $broker->forceFill(['role' => UserRole::Broker])->save();

        $this->assertSame(1, BrokerProfile::query()->where('user_id', $broker->id)->count());
        $profile = $broker->brokerProfile()->first();
        $this->assertSame(['Chosen Shop', 'old-name', 'Mine', 'brokers/logo.webp'], [$profile->display_name, $profile->slug, $profile->bio, $profile->logo_path]);
    }

    public function test_the_backfill_gives_missing_brokers_a_shop_and_can_run_again_without_changing_any(): void
    {
        $kept = User::factory()->create(['role' => UserRole::Broker, 'name' => 'Kept Shop']);
        $kept->brokerProfile()->first()->forceFill(['display_name' => 'Renamed', 'cover_path' => 'brokers/cover.webp'])->save();

        $missing = User::factory()->create(['role' => UserRole::Broker, 'name' => 'Missing Shop']);
        $twin = User::factory()->create(['role' => UserRole::Broker, 'name' => 'Missing Shop']);
        DB::table('broker_profiles')->whereIn('user_id', [$missing->id, $twin->id])->delete();

        $this->artisan('shopmate:backfill', ['step' => 'broker-profiles'])->assertSuccessful();

        $slugs = BrokerProfile::query()->whereIn('user_id', [$missing->id, $twin->id])->orderBy('user_id')->pluck('slug')->all();
        $this->assertSame(['missing-shop', 'missing-shop-2'], $slugs);
        $before = BrokerProfile::query()->orderBy('id')->get()->map->only(['id', 'user_id', 'display_name', 'slug', 'cover_path'])->all();

        $this->artisan('shopmate:backfill', ['step' => 'broker-profiles'])->assertSuccessful();

        $this->assertSame($before, BrokerProfile::query()->orderBy('id')->get()->map->only(['id', 'user_id', 'display_name', 'slug', 'cover_path'])->all());
        $this->assertSame('Renamed', $kept->brokerProfile()->first()->display_name);
        $this->assertSame('/brokers/kept-shop', $kept->brokerProfile()->first()->url());
    }

    public function test_the_sql_stock_rule_matches_total_free_stock(): void
    {
        $untracked = $this->product('Untracked');
        $plenty = $this->product('Plenty', 5);
        $none = $this->product('None', 0);
        $held = $this->product('All held', 2);
        $variantOpen = $this->product('Variant open', null);
        $variantOpen->variants()->create(['size' => 'M', 'stock_quantity' => 0]);
        $variantOpen->variants()->create(['size' => 'L', 'stock_quantity' => 3]);
        $variantGone = $this->product('Variant gone', null);
        $variantGone->variants()->create(['size' => 'M', 'stock_quantity' => 0]);
        $variantGone->variants()->create(['size' => 'L', 'stock_quantity' => 4])->forceFill(['archived_at' => now()])->save();
        $variantHeld = $this->product('Variant held', null);
        $heldVariant = $variantHeld->variants()->create(['size' => 'M', 'stock_quantity' => 1]);

        $this->hold($held, 2);
        $this->hold($variantHeld, 1, $heldVariant->id);
        // A hold that has run out stops counting.
        $this->hold($plenty, 5, null, now()->subMinute());

        $all = [$untracked, $plenty, $none, $held, $variantOpen, $variantGone, $variantHeld];
        $expected = collect($all)->filter(fn (Product $p): bool => Product::query()->with(['variants', 'activeReservations'])->find($p->id)->totalFreeStock() !== 0)->pluck('name')->sort()->values()->all();
        $actual = Product::query()->whereIn('id', collect($all)->pluck('id'))->inStock()->pluck('name')->sort()->values()->all();

        $this->assertSame(['Plenty', 'Untracked', 'Variant open'], $expected);
        $this->assertSame($expected, $actual);
    }

    public function test_storefront_pages_and_totals_count_only_what_can_be_bought(): void
    {
        config(['catalog.per_page' => 2]);
        $broker = User::factory()->create(['role' => UserRole::Broker, 'name' => 'Stock Shop']);

        foreach ([null, 5, 0, 0, 3] as $i => $stock) {
            $this->list($broker, $this->product("Item {$i}", $stock));
        }

        $this->get('/brokers/stock-shop')->assertInertia(fn (Assert $page) => $page
            ->has('products.data', 2)->where('products.total', 3)->where('products.last_page', 2));
        $this->get('/brokers/stock-shop?page=2')->assertInertia(fn (Assert $page) => $page
            ->has('products.data', 1)->where('products.total', 3));
        $this->get('/brokers')->assertInertia(fn (Assert $page) => $page
            ->where('brokers.data.0.listingsCount', 3));
    }

    public function test_a_shop_with_everything_sold_out_is_still_public(): void
    {
        $broker = User::factory()->create(['role' => UserRole::Broker, 'name' => 'Sold Out']);
        $this->list($broker, $this->product('Gone', 0));

        $this->get('/brokers/sold-out')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->has('products.data', 0)->where('products.total', 0));
    }

    private function hold(Product $product, int $quantity, ?int $variantId = null, $expires = null): void
    {
        $buyer = User::factory()->create();
        $order = Order::query()->create([
            'order_number' => 'SM-ST'.$product->id.$quantity.($variantId ?? 0), 'tx_ref' => 'flw-st-'.$product->id.'-'.$quantity.'-'.($variantId ?? 0),
            'buyer_id' => $buyer->id, 'seller_id' => $this->supplier->id, 'product_id' => $product->id, 'quantity' => $quantity,
            'unit_price' => '50000.00', 'gross_amount' => '50000.00', 'platform_fee_amount' => '0.00',
            'seller_net_amount' => '50000.00', 'currency' => 'UGX',
            'status' => OrderStatus::PendingPayment, 'payment_status' => PaymentStatus::Pending,
        ]);
        StockReservation::query()->create([
            'order_id' => $order->id, 'product_id' => $product->id, 'product_variant_id' => $variantId,
            'quantity' => $quantity, 'status' => StockReservation::HELD, 'expires_at' => $expires ?? now()->addHour(),
        ]);
    }
}
