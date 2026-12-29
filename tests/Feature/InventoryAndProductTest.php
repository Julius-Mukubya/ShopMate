<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\OrderStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\InventoryService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class InventoryAndProductTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        config([
            'services.flutterwave.secret_key' => 'FLWSECK_TEST-dummy',
            'services.flutterwave.webhook_secret_hash' => 'hash',
            'services.flutterwave.currency' => 'UGX',
        ]);
        $this->seller = User::factory()->create(['role' => UserRole::Seller]);
    }

    /** @param array<string, mixed> $attributes */
    private function product(array $attributes = []): Product
    {
        return $this->complete($this->seller->products()->create([
            'name' => 'Lamp',
            'category' => 'gadget',
            'price' => '10000.00',
            'stock_quantity' => 5,
            'status' => ProductStatus::Approved,
            ...$attributes,
        ]));
    }

    /** @param array<string, mixed> $extra */
    private function checkout(User $buyer, Product $product, int $quantity, array $extra = []): TestResponse
    {
        return $this->actingAs($buyer)->post(route('orders.checkout'), [
            'product_id' => $product->id,
            'quantity' => $quantity,
            'shipping_address' => 'Plot 1',
            'shipping_city' => 'Kampala',
            'shipping_phone' => '0700000000',
            ...$extra,
        ]);
    }

    private function fakeGateway(): void
    {
        Http::fake([
            '*/payments' => Http::response(['data' => ['link' => 'https://pay.test/x']]),
            '*/verify' => function ($request) {
                preg_match('#transactions/(\d+)/verify#', $request->url(), $match);
                $order = Order::query()->findOrFail((int) $match[1]);

                return Http::response(['data' => [
                    'status' => 'successful',
                    'tx_ref' => $order->tx_ref,
                    'currency' => 'UGX',
                    'amount' => (float) $order->gross_amount,
                ]]);
            },
        ]);
    }

    /** The fake gateway uses the order id as the transaction id. */
    private function pay(Order $order): void
    {
        $this->postJson(route('webhooks.flutterwave'), [
            'data' => ['id' => $order->id, 'tx_ref' => $order->tx_ref],
        ], ['verif-hash' => 'hash'])->assertOk();
    }

    private function free(Product $product): ?int
    {
        return app(InventoryService::class)->available($product->fresh());
    }

    public function test_pending_payments_hold_stock_and_supplier_and_broker_share_it(): void
    {
        $this->fakeGateway();
        $product = $this->product();
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $application = BrokerApplication::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $this->seller->id,
            'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup,
            'max_markup_percent' => '20.00',
        ]);
        $listing = BrokerListing::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $this->seller->id,
            'product_id' => $product->id,
            'broker_application_id' => $application->id,
            'markup_percent' => '10.00',
            'listing_price' => '11000.00',
            'status' => BrokerListingStatus::Active,
        ]);

        $this->checkout(User::factory()->create(), $product, 3)->assertSessionHasNoErrors();
        $this->assertSame(2, $this->free($product));

        $this->checkout(User::factory()->create(), $product, 3, ['broker_listing_id' => $listing->id])
            ->assertSessionHasErrors('quantity');
        $this->checkout(User::factory()->create(), $product, 2, ['broker_listing_id' => $listing->id])
            ->assertSessionHasNoErrors();

        $this->assertSame(0, $this->free($product));
        $this->assertSame(5, $product->fresh()->stock_quantity);
        $this->assertSame(2, Order::query()->count());
    }

    public function test_payment_commits_stock_once(): void
    {
        $this->fakeGateway();
        $product = $this->product();
        $this->checkout(User::factory()->create(), $product, 2);
        $order = Order::query()->firstOrFail();

        $this->pay($order);
        $this->pay($order);

        $this->assertSame(3, $product->fresh()->stock_quantity);
        $this->assertSame(3, $this->free($product));
        $this->assertSame('Lamp', $order->fresh()->product_name);
    }

    public function test_failed_and_expired_holds_free_the_stock(): void
    {
        $this->fakeGateway();
        $product = $this->product();
        $buyer = User::factory()->create();
        $this->checkout($buyer, $product, 4);
        $order = Order::query()->firstOrFail();

        $this->actingAs($buyer)->get(route('payments.flutterwave.callback', ['status' => 'cancelled', 'tx_ref' => $order->tx_ref]));
        $this->assertSame(5, $this->free($product));

        $this->checkout(User::factory()->create(), $product, 4);
        $this->assertSame(1, $this->free($product));
        $this->travel(31)->minutes();
        $this->assertSame(5, $this->free($product));
    }

    public function test_a_failed_payment_start_holds_nothing(): void
    {
        Http::fake(['*/payments' => Http::response([], 500)]);
        $product = $this->product();

        $this->checkout(User::factory()->create(), $product, 5)->assertSessionHasErrors('payment');

        $this->assertSame(5, $this->free($product));
    }

    public function test_late_payment_without_stock_is_flagged_and_cannot_ship_until_restocked(): void
    {
        $this->fakeGateway();
        $product = $this->product(['stock_quantity' => 1]);
        $this->checkout(User::factory()->create(), $product, 1);
        $late = Order::query()->firstOrFail();
        $this->travel(31)->minutes();
        $this->checkout(User::factory()->create(), $product, 1);
        $this->pay(Order::query()->latest('id')->firstOrFail());

        $this->pay($late);

        $this->assertSame(OrderStatus::NeedsAttention, $late->fresh()->status);
        $this->assertSame(0, $product->fresh()->stock_quantity);
        $update = fn (string $status) => $this->actingAs($this->seller)
            ->patch(route('seller.orders.update', $late), ['status' => $status]);
        $update('shipped')->assertSessionHasErrors('status');
        $update('processing')->assertSessionHasErrors('status');

        $product->update(['stock_quantity' => 2]);
        $update('processing')->assertSessionHasNoErrors();
        $this->assertSame(1, $product->fresh()->stock_quantity);
    }

    public function test_untracked_older_products_keep_selling(): void
    {
        $this->fakeGateway();
        $product = $this->product(['stock_quantity' => null]);

        $this->checkout(User::factory()->create(), $product, 500)->assertSessionHasNoErrors();
        $this->assertNull($this->free($product));
    }

    public function test_variants_have_their_own_stock_price_and_cart_lines(): void
    {
        $this->fakeGateway();
        $product = $this->product(['stock_quantity' => null]);
        $small = $product->variants()->create(['size' => 'S', 'stock_quantity' => 1]);
        $large = $product->variants()->create(['size' => 'L', 'price' => '15000.00', 'stock_quantity' => 3]);
        $buyer = User::factory()->create();

        $this->checkout($buyer, $product, 1)->assertSessionHasErrors('product_variant_id');

        foreach ([$small, $large] as $variant) {
            $this->actingAs($buyer)->post(route('cart.store'), [
                'product_id' => $product->id, 'product_variant_id' => $variant->id, 'quantity' => 1,
            ])->assertSessionHasNoErrors();
        }
        $this->assertSame(2, CartItem::query()->count());

        $this->checkout($buyer, $product, 2, ['product_variant_id' => $large->id])->assertSessionHasNoErrors();
        $order = Order::query()->firstOrFail();
        $this->assertSame('30000.00', $order->gross_amount);
        $this->assertSame('L', $order->variant_label);

        $this->pay($order);
        $this->assertSame(1, $large->fresh()->stock_quantity);
        $this->assertSame(1, $small->fresh()->stock_quantity);
    }

    public function test_removing_every_option_requires_a_stock_count_and_voids_old_cart_choices(): void
    {
        Http::fake();
        $product = $this->product(['stock_quantity' => null]);
        $variant = $product->variants()->create(['size' => 'S', 'stock_quantity' => 1]);
        $form = $this->form(['stock_quantity' => null]);

        $this->actingAs($this->seller)->patch(route('seller.products.update', $product), $form)
            ->assertSessionHasErrors('stock_quantity');

        $this->actingAs($this->seller)->patch(route('seller.products.update', $product), $this->form())
            ->assertSessionHasNoErrors();
        $product = $product->fresh();
        $product->update(['status' => ProductStatus::Approved]);

        $this->checkout(User::factory()->create(), $product, 1, ['product_variant_id' => $variant->id])
            ->assertSessionHasErrors('product_variant_id');
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_minimum_order_quantity_is_enforced(): void
    {
        Http::fake();
        $product = $this->product(['min_order_quantity' => 3]);

        $this->checkout(User::factory()->create(), $product, 2)->assertSessionHasErrors('quantity');
        $this->actingAs(User::factory()->create())
            ->post(route('cart.store'), ['product_id' => $product->id, 'quantity' => 1])
            ->assertSessionHasErrors('quantity');
        $this->assertDatabaseCount('orders', 0);
    }

    /** @return array<string, mixed> */
    private function form(array $extra = []): array
    {
        return ['name' => 'Basket', 'description' => 'A strong basket.', 'category' => 'home-living', 'price' => 20000, 'stock_quantity' => 7, 'images' => [UploadedFile::fake()->image('basket.jpg')], ...$extra];
    }

    public function test_photos_are_re_encoded_resized_and_removed(): void
    {
        $this->actingAs($this->seller)->post(route('seller.products.store'), $this->form([
            'images' => [UploadedFile::fake()->image('one.jpg', 2400, 1200), UploadedFile::fake()->image('two.png', 300, 300)],
        ]))->assertSessionHasNoErrors();

        $product = Product::query()->firstOrFail();
        $first = $product->images()->where('is_primary', true)->firstOrFail();
        Storage::disk('public')->assertExists([$first->path, $first->thumbnail_path]);
        $this->assertSame(1600, getimagesizefromstring(Storage::disk('public')->get($first->path))[0]);
        $this->assertSame(480, getimagesizefromstring(Storage::disk('public')->get($first->thumbnail_path))[0]);
        $this->assertStringNotContainsString('one', $first->path);

        $second = $product->images()->where('is_primary', false)->firstOrFail();
        $this->actingAs($this->seller)->patch(route('seller.products.update', $product), $this->form([
            'remove_image_ids' => [$first->id],
        ]))->assertSessionHasNoErrors();

        Storage::disk('public')->assertMissing([$first->path, $first->thumbnail_path]);
        $this->assertTrue($second->fresh()->is_primary);
    }

    public function test_unsafe_or_excess_uploads_are_refused(): void
    {
        $post = fn (array $images) => $this->actingAs($this->seller)
            ->post(route('seller.products.store'), $this->form(['images' => $images]));

        $post([UploadedFile::fake()->createWithContent('shell.jpg', '<?php echo 1;')])->assertSessionHasErrors('images');
        $post([UploadedFile::fake()->create('vector.svg', 5, 'image/svg+xml')])->assertSessionHasErrors('images.0');
        $post([UploadedFile::fake()->image('big.jpg')->size(6000)])->assertSessionHasErrors('images.0');
        $post(array_fill(0, 7, UploadedFile::fake()->image('a.jpg')))->assertSessionHasErrors('images');
        $this->assertDatabaseCount('products', 0);
    }

    public function test_editing_a_live_product_keeps_it_live_and_staff_can_take_it_down(): void
    {
        $product = $this->product(['name' => 'Basket', 'category' => 'home-living', 'description' => 'A strong basket.']);
        $update = fn (array $data) => $this->actingAs($this->seller)
            ->patch(route('seller.products.update', $product), $this->form($data))
            ->assertSessionHasNoErrors();

        $update(['price' => 25000, 'stock_quantity' => 2, 'images' => []]);
        $this->assertSame(ProductStatus::Approved, $product->fresh()->status);

        // A name or description change no longer takes the product off the shelf.
        $update(['name' => 'Bigger basket']);
        $this->assertSame(ProductStatus::Approved, $product->fresh()->status);
        $this->assertTrue($product->fresh()->isPublished());

        // Staff can take it down, with a reason; the shop must have it checked again to bring it back.
        $staff = User::factory()->create(['role' => UserRole::Operations]);
        $this->actingAs($staff)->post(route('admin.operations.products.reject', $product), ['note' => 'Not allowed on Aire'])->assertRedirect();
        $this->assertSame(ProductStatus::Rejected, $product->fresh()->status);
        $this->assertFalse($product->fresh()->isPublished());

        $update(['name' => 'Bigger basket, corrected']);
        $this->assertSame(ProductStatus::PendingReview, $product->fresh()->status);
        $this->assertFalse($product->fresh()->isPublished());
    }

    public function test_only_the_owner_can_edit_or_archive_and_orders_survive_archiving(): void
    {
        $this->fakeGateway();
        $product = $this->product();
        $this->checkout(User::factory()->create(), $product, 1);
        $other = User::factory()->create(['role' => UserRole::Seller]);

        $this->actingAs($other)->post(route('seller.products.archive', $product))->assertForbidden();
        $this->actingAs($other)->patch(route('seller.products.update', $product), $this->form())->assertForbidden();

        $this->actingAs($this->seller)->post(route('seller.products.archive', $product))->assertSessionHasNoErrors();
        $this->assertDatabaseCount('orders', 1);
        $this->get(route('catalog.product.show', $product->id))->assertStatus(410);
        $this->checkout(User::factory()->create(), $product->fresh(), 1)->assertSessionHasErrors('product_id');
    }

    public function test_demo_data_seeds_twice_without_duplicating(): void
    {
        $this->seed(DatabaseSeeder::class);
        $counts = [Product::query()->count(), User::query()->count(), Order::query()->count()];

        $this->seed(DatabaseSeeder::class);

        $this->assertSame($counts, [Product::query()->count(), User::query()->count(), Order::query()->count()]);
        $this->assertGreaterThan(30, $counts[0]);
        $this->assertSame(0, Product::query()->doesntHave('images')->count());
    }
}
