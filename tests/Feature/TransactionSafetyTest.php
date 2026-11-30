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
use App\Models\CartItem;
use App\Models\Order;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoMarketplaceSeeder;
use Database\Seeders\FeaturedProductSeeder;
use Database\Seeders\RoleUsersSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TransactionSafetyTest extends TestCase
{
    use RefreshDatabase;

    private const PAY_URL = 'https://checkout.flutterwave.com/v3/hosted/pay/safety';

    private User $seller;

    private User $buyer;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.flutterwave.secret_key' => 'FLWSECK_TEST-dummy',
            'services.flutterwave.webhook_secret_hash' => 'hash',
            'services.flutterwave.base_url' => 'https://api.flutterwave.com/v3',
            'services.flutterwave.currency' => 'UGX',
        ]);

        $this->seller = User::factory()->create(['role' => UserRole::Seller]);
        $this->buyer = User::factory()->create(['role' => UserRole::Customer]);
        $this->product = $this->seller->products()->create([
            'name' => 'Kettle',
            'price' => '100000.00',
            'status' => ProductStatus::Approved,
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function checkoutData(array $overrides = []): array
    {
        return [
            'product_id' => $this->product->id,
            'quantity' => 1,
            'shipping_address' => 'Plot 1 Kampala Road',
            'shipping_city' => 'Kampala',
            'shipping_phone' => '+256 700 000000',
            ...$overrides,
        ];
    }

    private function fakePaymentLink(): void
    {
        Http::fake(['*/payments' => Http::response(['data' => ['link' => self::PAY_URL]])]);
    }

    private function fakeVerification(Order $order, string $status = 'successful'): void
    {
        Http::fake(['*/verify' => Http::response(['data' => [
            'status' => $status,
            'tx_ref' => $order->tx_ref,
            'currency' => 'UGX',
            'amount' => (float) $order->gross_amount,
        ]])]);
    }

    private function webhook(Order $order, int $transactionId): void
    {
        $this->postJson(route('webhooks.flutterwave'), [
            'data' => ['id' => $transactionId, 'tx_ref' => $order->tx_ref],
        ], ['verif-hash' => 'hash'])->assertOk();
    }

    private function makeOrder(OrderStatus $status, PaymentStatus $payment): Order
    {
        return Order::query()->create([
            'order_number' => 'SM-SAFE0001',
            'tx_ref' => 'flw-safe-1',
            'buyer_id' => $this->buyer->id,
            'seller_id' => $this->seller->id,
            'product_id' => $this->product->id,
            'quantity' => 1,
            'unit_price' => '100000.00',
            'gross_amount' => '100000.00',
            'platform_fee_amount' => '5000.00',
            'broker_earning_amount' => '0.00',
            'seller_net_amount' => '95000.00',
            'currency' => 'UGX',
            'status' => $status,
            'payment_status' => $payment,
        ]);
    }

    private function brokerListing(BrokerPricingModel $model, string $price = '115000.00'): BrokerListing
    {
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $application = BrokerApplication::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $this->seller->id,
            'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => $model,
            'max_markup_percent' => '20.00',
        ]);

        return BrokerListing::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $this->seller->id,
            'product_id' => $this->product->id,
            'broker_application_id' => $application->id,
            'markup_percent' => '15.00',
            'listing_price' => $price,
            'status' => BrokerListingStatus::Active,
        ]);
    }

    // ---- Production accounts ----

    public function test_seeders_create_no_accounts_in_production(): void
    {
        $before = User::query()->count();
        $this->app['env'] = 'production';

        foreach ([DatabaseSeeder::class, RoleUsersSeeder::class, FeaturedProductSeeder::class, DemoMarketplaceSeeder::class] as $seeder) {
            $this->app->make($seeder)->run();
        }

        $this->assertSame($before, User::query()->count());
    }

    public function test_default_passwords_are_replaced_without_deleting_accounts(): void
    {
        $admin = User::factory()->create(['email' => 'superadmin@shopmate.ug', 'role' => UserRole::Superadmin, 'password' => 'password']);
        $renamedStaff = User::factory()->create(['role' => UserRole::Finance, 'password' => 'password']);
        $changed = User::factory()->create(['email' => 'support@shopmate.ug', 'role' => UserRole::Support, 'password' => 'A-different-secret-1']);
        $ordinary = User::factory()->create(['role' => UserRole::Customer, 'password' => 'password']);

        $this->artisan('shopmate:secure-default-accounts', ['--dry-run' => true])->assertSuccessful();
        $this->assertTrue(Hash::check('password', $admin->fresh()->password));

        $this->artisan('shopmate:secure-default-accounts')->assertSuccessful();

        $this->assertFalse(Hash::check('password', $admin->fresh()->password));
        $this->assertFalse(Hash::check('password', $renamedStaff->fresh()->password));
        $this->assertTrue(Hash::check('A-different-secret-1', $changed->fresh()->password));
        $this->assertTrue(Hash::check('password', $ordinary->fresh()->password));
    }

    public function test_bootstrap_admin_requires_a_strong_password(): void
    {
        config(['marketplace.bootstrap_admin' => ['email' => 'owner@example.com', 'password' => 'short']]);
        $this->artisan('shopmate:create-admin')->assertFailed();
        $this->assertDatabaseMissing('users', ['email' => 'owner@example.com']);

        config(['marketplace.bootstrap_admin.password' => 'Long-enough-secret-9']);
        $this->artisan('shopmate:create-admin')->assertSuccessful();

        $owner = User::query()->where('email', 'owner@example.com')->firstOrFail();
        $this->assertSame(UserRole::Superadmin, $owner->role);
        $this->assertTrue(Hash::check('Long-enough-secret-9', $owner->password));
    }

    // ---- Order status ----

    public function test_unpaid_orders_cannot_be_shipped_or_delivered(): void
    {
        $order = $this->makeOrder(OrderStatus::PendingPayment, PaymentStatus::Pending);

        foreach ([OrderStatus::Processing, OrderStatus::Shipped, OrderStatus::Delivered] as $status) {
            $this->actingAs($this->seller)
                ->patch(route('seller.orders.update', $order), ['status' => $status->value])
                ->assertSessionHasErrors('status');
        }

        $this->assertSame(OrderStatus::PendingPayment, $order->fresh()->status);
    }

    public function test_paid_orders_only_move_forward_one_step(): void
    {
        $order = $this->makeOrder(OrderStatus::Processing, PaymentStatus::Successful);
        $update = fn (OrderStatus $status) => $this->actingAs($this->seller)
            ->patch(route('seller.orders.update', $order), ['status' => $status->value]);

        $update(OrderStatus::Delivered)->assertSessionHasErrors('status');
        $update(OrderStatus::Shipped)->assertSessionHasNoErrors();
        $update(OrderStatus::Processing)->assertSessionHasErrors('status');
        $update(OrderStatus::Delivered)->assertSessionHasNoErrors();
        $update(OrderStatus::Shipped)->assertSessionHasErrors('status');

        $this->assertSame(OrderStatus::Delivered, $order->fresh()->status);
    }

    // ---- Checkout ----

    public function test_checkout_requires_delivery_details_and_a_usable_phone(): void
    {
        Http::fake();

        $this->actingAs($this->buyer)
            ->post(route('orders.checkout'), ['product_id' => $this->product->id, 'quantity' => 1])
            ->assertSessionHasErrors(['shipping_address', 'shipping_city', 'shipping_phone']);

        $this->actingAs($this->buyer)
            ->post(route('orders.checkout'), $this->checkoutData(['shipping_phone' => 'call me']))
            ->assertSessionHasErrors('shipping_phone');

        $this->assertDatabaseCount('orders', 0);
        Http::assertNothingSent();
    }

    public function test_saved_delivery_details_are_used_when_the_form_omits_them(): void
    {
        $this->fakePaymentLink();
        $this->buyer->update(['shipping_address' => 'Saved Road', 'shipping_city' => 'Jinja', 'phone' => '0700000000']);

        $this->actingAs($this->buyer)
            ->post(route('orders.checkout'), ['product_id' => $this->product->id, 'quantity' => 1])
            ->assertRedirect(self::PAY_URL);

        $this->assertSame('Saved Road', Order::query()->firstOrFail()->getAttribute('shipping_address'));
    }

    public function test_repeating_a_checkout_reuses_the_unpaid_order(): void
    {
        $this->fakePaymentLink();

        for ($i = 0; $i < 3; $i++) {
            $this->actingAs($this->buyer)
                ->post(route('orders.checkout'), $this->checkoutData())
                ->assertRedirect(self::PAY_URL);
        }

        $this->assertDatabaseCount('orders', 1);
        Http::assertSentCount(1);

        // A different quantity is a different purchase.
        $this->actingAs($this->buyer)->post(route('orders.checkout'), $this->checkoutData(['quantity' => 2]));
        $this->assertDatabaseCount('orders', 2);
    }

    public function test_a_second_submission_is_refused_while_the_first_is_in_progress(): void
    {
        Http::fake();
        $lock = Cache::lock("checkout:{$this->buyer->id}", 60);
        $this->assertTrue($lock->get());

        $this->actingAs($this->buyer)
            ->post(route('orders.checkout'), $this->checkoutData())
            ->assertSessionHasErrors('payment');

        $this->assertDatabaseCount('orders', 0);
        $lock->release();
    }

    public function test_failed_payment_start_leaves_no_order_awaiting_payment(): void
    {
        Http::fake(['*/payments' => Http::sequence()
            ->push([], 500)
            ->push(['data' => ['link' => self::PAY_URL]])]);

        $this->actingAs($this->buyer)
            ->post(route('orders.checkout'), $this->checkoutData())
            ->assertSessionHasErrors('payment');

        $failed = Order::query()->firstOrFail();
        $this->assertSame(OrderStatus::Cancelled, $failed->status);
        $this->assertSame(PaymentStatus::Failed, $failed->payment_status);

        $this->actingAs($this->buyer)
            ->post(route('orders.checkout'), $this->checkoutData())
            ->assertRedirect(self::PAY_URL);

        $this->assertSame(1, Order::query()->where('status', OrderStatus::PendingPayment)->count());
    }

    // ---- Settlement and cart ----

    public function test_payment_clears_only_what_was_paid_for_and_only_once(): void
    {
        $this->fakePaymentLink();
        $item = CartItem::query()->create(['user_id' => $this->buyer->id, 'product_id' => $this->product->id, 'quantity' => 2]);

        $this->actingAs($this->buyer)->post(route('orders.checkout'), $this->checkoutData(['quantity' => 2, 'cart_item_id' => $item->id]));
        $order = Order::query()->firstOrFail();
        $this->assertDatabaseCount('cart_items', 1);

        // The buyer adds one more before the payment is confirmed.
        $item->update(['quantity' => 3]);
        $this->fakeVerification($order);

        $this->webhook($order, 111);
        $this->webhook($order, 111);
        $this->webhook($order, 222);

        $this->assertSame(1, $item->fresh()->quantity);
        $order->refresh();
        $this->assertSame('111', $order->flw_transaction_id);
        $this->assertSame('190000.00', $order->seller_net_amount);
    }

    public function test_buying_directly_leaves_the_cart_alone(): void
    {
        $this->fakePaymentLink();
        CartItem::query()->create(['user_id' => $this->buyer->id, 'product_id' => $this->product->id, 'quantity' => 1]);

        $this->actingAs($this->buyer)->post(route('orders.checkout'), $this->checkoutData());
        $order = Order::query()->firstOrFail();
        $this->fakeVerification($order);
        $this->webhook($order, 111);

        $this->assertDatabaseCount('cart_items', 1);
    }

    public function test_pending_payment_is_not_marked_failed_and_others_cannot_fail_it(): void
    {
        $order = $this->makeOrder(OrderStatus::PendingPayment, PaymentStatus::Pending);

        $this->actingAs(User::factory()->create())->get(route('payments.flutterwave.callback', [
            'status' => 'cancelled', 'tx_ref' => $order->tx_ref,
        ]));
        $this->assertSame(PaymentStatus::Pending, $order->fresh()->payment_status);

        $this->fakeVerification($order, 'pending');
        $this->webhook($order, 111);
        $this->assertSame(PaymentStatus::Pending, $order->fresh()->payment_status);
    }

    // ---- Broker markup ----

    public function test_commission_only_offers_cannot_be_bought_or_shown(): void
    {
        $listing = $this->brokerListing(BrokerPricingModel::Commission);
        Http::fake();

        $this->actingAs($this->buyer)
            ->post(route('orders.checkout'), $this->checkoutData(['broker_listing_id' => $listing->id]))
            ->assertSessionHasErrors('broker_listing_id');
        $this->actingAs($this->buyer)
            ->post(route('cart.store'), ['product_id' => $this->product->id, 'broker_listing_id' => $listing->id, 'quantity' => 1])
            ->assertSessionHasErrors('broker_listing_id');

        $this->get(route('catalog.product.show', $this->product->id))
            ->assertInertia(fn (Assert $page) => $page->has('product.options.0.offers', 1));
    }

    public function test_lowering_the_platform_cap_blocks_offers_above_it(): void
    {
        $listing = $this->brokerListing(BrokerPricingModel::Markup);
        PlatformSetting::setValue('broker_markup_cap', 10);
        Http::fake();

        $this->actingAs($this->buyer)
            ->post(route('orders.checkout'), $this->checkoutData(['broker_listing_id' => $listing->id]))
            ->assertSessionHasErrors('broker_listing_id');
        $this->get(route('catalog.product.show', $this->product->id))
            ->assertInertia(fn (Assert $page) => $page->has('product.options.0.offers', 1));

        $listing->update(['status' => BrokerListingStatus::Paused]);
        $this->actingAs($listing->broker)
            ->patch(route('broker.listings.update', $listing), ['status' => 'active'])
            ->assertSessionHasErrors('markup_percent');
    }

    public function test_approvals_and_settings_follow_the_admin_cap_and_markup_model(): void
    {
        PlatformSetting::setValue('broker_markup_cap', 8);
        SellerProfile::query()->create([
            'user_id' => $this->seller->id,
            'business_name' => 'Old Terms Ltd',
            'broker_pricing_model' => BrokerPricingModel::Commission,
            'max_markup_percent' => '20.00',
        ]);
        $application = BrokerApplication::query()->create([
            'broker_id' => User::factory()->create(['role' => UserRole::Broker])->id,
            'seller_id' => $this->seller->id,
            'status' => BrokerApplicationStatus::Pending,
        ]);

        $this->actingAs($this->seller)->post(route('seller.brokers.approve', $application));

        $application->refresh();
        $this->assertSame(BrokerPricingModel::Markup, $application->pricing_model);
        $this->assertSame('8.00', $application->max_markup_percent);

        $settings = ['is_accepting_brokers' => true, 'max_markup_percent' => 12];
        $this->actingAs($this->seller)
            ->patch(route('seller.broker-settings.update'), $settings)
            ->assertSessionHasErrors('max_markup_percent');
        $this->actingAs($this->seller)
            ->patch(route('seller.broker-settings.update'), [...$settings, 'max_markup_percent' => 8, 'broker_pricing_model' => 'commission'])
            ->assertSessionHasErrors('broker_pricing_model');
    }
}
