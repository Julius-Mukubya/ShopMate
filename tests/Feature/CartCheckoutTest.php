<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\BrokerProfile;
use App\Models\CartItem;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\PaymentAttempt;
use App\Models\PaymentGroup;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Seo\ProductSeo;
use App\Services\BrokerListingService;
use App\Services\RefundService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CartCheckoutTest extends TestCase
{
    use RefreshDatabase;

    private User $buyer;

    private Product $own;

    private Product $brokered;

    private BrokerListing $listing;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.flutterwave.secret_key' => 'FLWSECK_TEST-dummy', 'services.flutterwave.webhook_secret_hash' => 'h',
            'services.flutterwave.base_url' => 'https://api.flutterwave.com/v3', 'services.flutterwave.currency' => 'UGX',
            'marketplace.platform_fee_percent' => 5,
        ]);

        $supplier = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Owner']);
        SellerProfile::query()->create(['user_id' => $supplier->id, 'business_name' => 'Kampala Electronics']);
        $other = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Other']);
        SellerProfile::query()->create(['user_id' => $other->id, 'business_name' => 'Ntinda Homeware']);
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        BrokerProfile::forBroker($broker)->update(['display_name' => 'Smart Gadgets']);
        BrokerApplication::query()->create([
            'broker_id' => $broker->id, 'seller_id' => $supplier->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00',
        ]);

        $this->own = $this->product($other, 'Cooking pot', '30000.00', 10);
        $this->brokered = $this->product($supplier, 'Laptop', '100000.00', 10, ['broker_earning_model' => 'commission', 'broker_earning_percent' => '10.00']);
        $this->listing = app(BrokerListingService::class)->request($broker, $this->brokered, null);
        $this->buyer = User::factory()->create(['role' => UserRole::Customer]);

        Http::fake(function ($request) {
            if (str_ends_with($request->url(), '/payments')) {
                if (config('test.fail')) {
                    return Http::response([], 500);
                }

                return Http::response(['status' => 'success', 'data' => ['link' => 'https://checkout.flutterwave.com/v3/hosted/pay/group']], 200);
            }

            $group = PaymentGroup::query()->firstOrFail();

            return Http::response(['status' => 'success', 'data' => [
                'id' => 888, 'status' => 'successful', 'currency' => 'UGX', 'amount' => (float) $group->amount - (float) config('test.short', 0), 'tx_ref' => $group->tx_ref,
            ]], 200);
        });
    }

    /** @param  array<string, mixed>  $extra */
    private function product(User $seller, string $name, string $price, int $stock, array $extra = []): Product
    {
        $product = $seller->products()->create(['name' => $name, 'category' => 'electronics', 'price' => $price, 'status' => ProductStatus::Approved]);
        $product->forceFill(['stock_quantity' => $stock, ...$extra])->save();

        return $this->complete($product);
    }

    private function fillCart(): void
    {
        CartItem::query()->create(['user_id' => $this->buyer->id, 'product_id' => $this->own->id, 'broker_listing_id' => null, 'quantity' => 2]);
        CartItem::query()->create(['user_id' => $this->buyer->id, 'product_id' => $this->brokered->id, 'broker_listing_id' => $this->listing->id, 'quantity' => 1]);
    }

    /** @return array<string, mixed> */
    private function form(string $key = 'abcdefghijklmnop1234'): array
    {
        return [
            'idempotency_key' => $key, 'delivery_option' => 'supplier', 'payment_method' => 'flutterwave',
            'shipping_address' => 'Plot 14', 'shipping_city' => 'Kampala', 'shipping_phone' => '+256 700 000000',
        ];
    }

    private function coupon(string $type, int $value, array $extra = []): Coupon
    {
        return Coupon::query()->create(['code' => 'SAVE', 'type' => $type, 'value' => $value, ...$extra]);
    }

    public function test_a_promo_code_is_checked_and_its_discount_never_passes_the_commission(): void
    {
        $this->fillCart();
        $this->coupon('fixed', 4000);
        $check = fn (string $code) => $this->actingAs($this->buyer)->postJson('/checkout/coupon', ['code' => $code, 'payment_method' => 'flutterwave']);

        $check(' save ')->assertOk()->assertJsonPath('ok', true)->assertJsonPath('code', 'SAVE')->assertJsonPath('discount', '4000.00');
        $check('NOPE')->assertOk()->assertJsonPath('ok', false)->assertJsonPath('message', 'This code does not exist.');

        // A bigger code is held to what Aire earns in commission on each line (5% of 160,000).
        Coupon::query()->update(['type' => 'percentage', 'value' => 50]);
        $check('SAVE')->assertJsonPath('discount', '8000.00');
    }

    public function test_an_online_order_with_a_promo_code_is_paid_for_less_and_the_supplier_still_earns_in_full(): void
    {
        $this->fillCart();
        $coupon = $this->coupon('fixed', 4000);

        $this->actingAs($this->buyer)->post('/checkout', [...$this->form(), 'coupon_code' => 'save'])->assertRedirect('https://checkout.flutterwave.com/v3/hosted/pay/group');
        $group = PaymentGroup::query()->firstOrFail();
        $orders = Order::query()->where('payment_group_id', $group->id)->orderBy('id')->get();

        $this->assertSame('156000.00', $group->amount);
        $this->assertEquals(4000, $orders->sum(fn (Order $o): float => (float) $o->discount_amount));
        $this->assertEquals(160000, $orders->sum(fn (Order $o): float => (float) $o->gross_amount));
        $this->assertSame(1, $coupon->refresh()->uses_count);
        $this->assertSame(2, CouponRedemption::query()->count());

        $this->actingAs($this->buyer)->get(route('payments.flutterwave.callback', ['status' => 'successful', 'tx_ref' => $group->tx_ref, 'transaction_id' => '888']))->assertRedirect(route('orders.index'));

        // Earnings are on the full price; Aire's own entry takes the discount.
        $pot = $orders->firstWhere('broker_listing_id', null);
        $this->assertEquals(57000, LedgerEntry::query()->where('order_id', $pot->id)->where('entry_type', 'sale_earning')->sum('amount'));
        $this->assertEquals(-4000, LedgerEntry::query()->where('entry_type', 'coupon_discount')->sum('amount'));
        $this->assertEquals(156000, LedgerEntry::query()->where('source_type', 'order')->sum('amount'));
    }

    public function test_a_code_is_used_once_per_customer_and_a_cancelled_payment_gives_it_back(): void
    {
        $this->fillCart();
        $coupon = $this->coupon('fixed', 4000, ['max_uses' => 5]);
        $this->actingAs($this->buyer)->post('/checkout', [...$this->form(), 'coupon_code' => 'SAVE']);
        $group = PaymentGroup::query()->firstOrFail();

        // While that payment is open the same customer cannot use the code again.
        $this->actingAs($this->buyer)->postJson('/checkout/coupon', ['code' => 'SAVE'])->assertJsonPath('message', 'You have already used this code.');

        $this->actingAs($this->buyer)->get(route('payments.flutterwave.callback', ['status' => 'cancelled', 'tx_ref' => $group->tx_ref]));

        $this->assertSame(0, $coupon->refresh()->uses_count);
        $this->assertSame(0, CouponRedemption::query()->count());
        $this->actingAs($this->buyer)->postJson('/checkout/coupon', ['code' => 'SAVE'])->assertJsonPath('ok', true);
    }

    public function test_a_code_that_cannot_be_used_stops_the_checkout_and_cash_on_delivery_collects_the_reduced_amount(): void
    {
        $this->fillCart();
        $this->coupon('fixed', 4000, ['expires_at' => now()->subDay()]);

        $this->actingAs($this->buyer)->post('/checkout', [...$this->form(), 'coupon_code' => 'SAVE'])->assertSessionHasErrors('coupon_code');
        $this->assertSame(0, Order::query()->count());

        Coupon::query()->update(['expires_at' => null]);
        $this->actingAs($this->buyer)->post('/checkout', [...$this->form(), 'payment_method' => 'cod', 'coupon_code' => 'SAVE'])->assertRedirect();

        $order = Order::query()->firstOrFail();
        $this->assertSame('156000.00', PaymentGroup::query()->value('amount'));
        $this->assertSame(bcsub($order->gross_amount, $order->discount_amount, 2), $order->payableAmount());
    }

    public function test_the_checkout_page_shows_the_amount_the_server_works_out_and_never_the_earnings(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->get('/checkout')->assertInertia(fn (Assert $page) => $page
            ->component('cart/checkout')
            ->where('subtotal', '160000.00')
            ->where('currency', 'UGX')
            ->where('blocked', false)
            ->has('lines', 2)
            ->where('deliveryOptions.0.key', 'supplier')
            ->where('deliveryOptions.0.cost', '0.00')
            ->where('paymentMethods.0.key', 'cod')
            ->where('paymentMethods.0.enabled', true)
            ->where('paymentMethods.1.key', 'flutterwave')
            ->missing('lines.0.brokerEarning')
            ->missing('lines.1.commission'));

        $body = json_encode($this->actingAs($this->buyer)->get('/checkout', ['X-Inertia' => 'true', 'X-Inertia-Version' => ''])->getContent());
        $this->assertStringNotContainsString('earning', (string) $body);
        $this->assertStringNotContainsString('platform_fee', (string) $body);
    }

    public function test_an_empty_cart_goes_back_to_the_cart_and_guests_to_login(): void
    {
        $this->actingAs($this->buyer)->get('/checkout')->assertRedirect(route('cart.index'));
        auth()->logout();
        $this->get('/checkout')->assertRedirect(route('login'));
    }

    public function test_online_methods_are_offered_only_when_the_gateway_is_on(): void
    {
        $this->fillCart();
        config(['services.flutterwave.enabled' => false]);

        $this->actingAs($this->buyer)->get('/checkout')->assertInertia(fn (Assert $page) => $page
            ->where('paymentMethods.0.key', 'cod')
            ->where('paymentMethods.1.enabled', false)
            ->where('paymentMethods.1.note', 'Service not available')
            ->where('paymentMethods.2.enabled', false));
        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertSessionHasErrors('payment_method');
        $this->assertSame(0, Order::query()->count());
    }

    public function test_one_payment_covers_every_line_and_each_line_stays_its_own_order(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertRedirect('https://checkout.flutterwave.com/v3/hosted/pay/group');

        $group = PaymentGroup::query()->firstOrFail();
        $orders = Order::query()->where('payment_group_id', $group->id)->orderBy('id')->get();

        $this->assertSame('160000.00', $group->amount);
        $this->assertCount(2, $orders);
        $this->assertEquals(160000, $orders->sum(fn (Order $o): float => (float) $o->gross_amount));
        // The brokered line keeps the supplier's price and records the agreed commission.
        $broker = $orders->firstWhere('broker_listing_id', $this->listing->id);
        $this->assertSame(['100000.00', '10000.00', 'commission', 'Smart Gadgets', 'Kampala Electronics'], [$broker->gross_amount, $broker->broker_earning_amount, $broker->broker_earning_model, $broker->broker_name, $broker->shop_name]);
        $this->assertSame([OrderStatus::PendingPayment], $orders->pluck('status')->unique()->all());
        $this->assertSame(8, $this->own->refresh()->load(['variants', 'activeReservations'])->totalFreeStock());
        // The account's saved address is untouched unless asked for.
        $this->assertNull($this->buyer->refresh()->shipping_address);
    }

    public function test_the_same_checkout_sent_twice_makes_one_payment_and_a_changed_one_is_refused(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertRedirect();
        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertRedirect('https://checkout.flutterwave.com/v3/hosted/pay/group');

        $this->assertSame(1, PaymentGroup::query()->count());
        $this->assertSame(2, Order::query()->count());

        CartItem::query()->where('product_id', $this->own->id)->update(['quantity' => 3]);
        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertSessionHasErrors('payment');
        $this->assertSame(1, PaymentGroup::query()->count());
    }

    public function test_a_payment_that_cannot_start_leaves_nothing_held_or_charged(): void
    {
        $this->fillCart();
        config(['test.fail' => true]);

        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertSessionHasErrors('payment');

        $this->assertSame(0, Order::query()->where('status', OrderStatus::PendingPayment)->count());
        $this->assertSame(['failed'], PaymentGroup::query()->pluck('status')->all());
        $this->assertSame(10, $this->own->refresh()->load(['variants', 'activeReservations'])->totalFreeStock());
        $this->assertSame(2, CartItem::query()->count());
    }

    public function test_a_line_that_cannot_be_bought_stops_the_whole_checkout_without_creating_anything(): void
    {
        $this->fillCart();
        $this->own->forceFill(['stock_quantity' => 1])->save();

        $this->actingAs($this->buyer)->get('/checkout')->assertInertia(fn (Assert $page) => $page->where('blocked', true)->where('lines.0.problem', 'Only 1 left.'));
        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertSessionHasErrors('cart');

        $this->assertSame(0, Order::query()->count());
        $this->assertSame(0, PaymentGroup::query()->count());

        // A broker listing that stopped being sellable is reported, not swapped for another trader.
        $this->own->forceFill(['stock_quantity' => 10])->save();
        $this->brokered->forceFill(['broker_earning_percent' => '12.00'])->save();
        $this->actingAs($this->buyer)->post('/checkout', $this->form('zyxwvutsrqponmlk9876'))->assertSessionHasErrors('cart');
        $this->assertSame(0, Order::query()->count());
    }

    public function test_the_payment_is_verified_once_and_settles_every_order_with_its_own_earnings(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->form());
        $group = PaymentGroup::query()->firstOrFail();

        $this->actingAs($this->buyer)->get(route('payments.flutterwave.callback', ['status' => 'successful', 'tx_ref' => $group->tx_ref, 'transaction_id' => '888']))
            ->assertRedirect(route('orders.index'));

        $this->assertSame('successful', $group->refresh()->status);
        $orders = Order::query()->where('payment_group_id', $group->id)->get();
        $this->assertSame([PaymentStatus::Successful], $orders->pluck('payment_status')->unique()->all());
        $this->assertSame([OrderStatus::Processing], $orders->pluck('status')->unique()->all());
        $this->assertSame(0, CartItem::query()->count());
        $this->assertSame(8, (int) $this->own->refresh()->stock_quantity);

        $broker = $orders->firstWhere('broker_listing_id', $this->listing->id);
        $this->assertEquals(10000, LedgerEntry::query()->where('order_id', $broker->id)->where('entry_type', 'broker_earning')->sum('amount'));
        $this->assertEquals(85000, LedgerEntry::query()->where('order_id', $broker->id)->where('entry_type', 'sale_earning')->sum('amount'));
        $this->assertEquals(57000, LedgerEntry::query()->where('order_id', $orders->firstWhere('broker_listing_id', null)->id)->where('entry_type', 'sale_earning')->sum('amount'));

        // One attempt for the one provider transaction, for the whole amount.
        $this->assertSame(1, PaymentAttempt::query()->count());
        $this->assertSame([$group->id, '160000.00'], [PaymentAttempt::query()->first()->payment_group_id, PaymentAttempt::query()->first()->amount]);

        // The same confirmation again (callback and webhook arrive together) changes nothing.
        $before = LedgerEntry::query()->count();
        $this->get(route('payments.flutterwave.callback', ['status' => 'successful', 'tx_ref' => $group->tx_ref, 'transaction_id' => '888']));
        $this->postJson(route('webhooks.flutterwave'), ['data' => ['tx_ref' => $group->tx_ref, 'id' => 888]], ['verif-hash' => 'h'])->assertOk();
        $this->assertSame($before, LedgerEntry::query()->count());
        $this->assertSame(1, PaymentAttempt::query()->count());
    }

    public function test_a_payment_for_less_than_the_total_settles_nothing(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->form());
        $group = PaymentGroup::query()->firstOrFail();
        config(['test.short' => 1]);

        $this->actingAs($this->buyer)->get(route('payments.flutterwave.callback', ['status' => 'successful', 'tx_ref' => $group->tx_ref, 'transaction_id' => '888']))
            ->assertRedirect(route('orders.index'));

        $this->assertSame('failed', $group->refresh()->status);
        $this->assertSame(0, LedgerEntry::query()->count());
        $this->assertSame([PaymentStatus::Failed], Order::query()->pluck('payment_status')->unique()->all());
    }

    public function test_a_cancelled_payment_frees_the_stock_for_every_order(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->form());
        $group = PaymentGroup::query()->firstOrFail();

        $this->actingAs($this->buyer)->get(route('payments.flutterwave.callback', ['status' => 'cancelled', 'tx_ref' => $group->tx_ref]))->assertRedirect(route('orders.index'));

        $this->assertSame('failed', $group->refresh()->status);
        $this->assertSame(10, $this->own->refresh()->load(['variants', 'activeReservations'])->totalFreeStock());
        $this->assertSame(2, CartItem::query()->count());
    }

    public function test_a_refund_on_one_order_of_a_cart_payment_touches_only_that_order(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->form());
        $group = PaymentGroup::query()->firstOrFail();
        $this->actingAs($this->buyer)->get(route('payments.flutterwave.callback', ['status' => 'successful', 'tx_ref' => $group->tx_ref, 'transaction_id' => '888']));

        $broker = Order::query()->where('broker_listing_id', $this->listing->id)->firstOrFail();
        $finance = User::factory()->create(['role' => UserRole::Finance]);
        $service = app(RefundService::class);
        $refund = $service->request($broker, $this->buyer, '40000.00', 'Damaged');
        $service->approve($refund, $finance, 'supplier', 'Approved');
        $service->complete($refund->refresh(), $finance, 'REF-1', 'Returned');

        $this->assertEquals(-40000, LedgerEntry::query()->where('entry_type', 'refund')->sum('amount'));
        $this->assertSame(1, LedgerEntry::query()->where('entry_type', 'refund')->where('order_id', $broker->id)->count());
        $this->assertSame('40000.00', $broker->refresh()->settlement->refunded_amount);
        $this->assertSame('0.00', Order::query()->where('broker_listing_id', null)->firstOrFail()->settlement->refunded_amount);

        $this->expectException(ValidationException::class);
        $service->request($broker, $this->buyer, '60000.01', 'More than is left');
    }

    public function test_the_address_book_changes_only_when_asked(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', [...$this->form(), 'save_address' => true]);

        $this->assertSame(1, $this->buyer->addresses()->count());
        $this->assertSame('Plot 14', $this->buyer->addresses()->first()->address);
    }

    public function test_a_choice_the_server_does_not_offer_is_refused(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', [...$this->form(), 'delivery_option' => 'pickup'])->assertSessionHasErrors('delivery_option');
        $this->actingAs($this->buyer)->post('/checkout', [...$this->form(), 'payment_method' => 'paypal'])->assertSessionHasErrors('payment_method');
        $this->assertSame(0, Order::query()->count());
    }

    private function viewBy(string $viewer, Product ...$products): void
    {
        foreach ($products as $product) {
            DB::table('product_views')->insertOrIgnore(['product_id' => $product->id, 'viewer_key' => hash('sha256', $viewer), 'viewed_on' => now()->toDateString()]);
        }
    }

    public function test_customers_also_viewed_appears_only_from_real_shared_views_and_hides_otherwise(): void
    {
        $extra = [$this->product($this->own->seller, 'Kettle', '20000.00', 5), $this->product($this->own->seller, 'Toaster', '25000.00', 5)];

        // Nobody has looked at anything: nothing is shown, nothing is invented.
        $this->getJson("/also-viewed?ids={$this->brokered->id}")->assertOk()->assertExactJson([]);

        // Two customers is below the threshold of three.
        foreach (['a', 'b'] as $viewer) {
            $this->viewBy($viewer, $this->brokered, ...$extra);
        }
        $this->getJson("/also-viewed?ids={$this->brokered->id}")->assertExactJson([]);

        // A third makes it a pattern.
        $this->viewBy('c', $this->brokered, ...$extra);
        $cards = $this->getJson("/also-viewed?ids={$this->brokered->id}")->assertOk()->json();
        $this->assertEqualsCanonicalizing(['Kettle', 'Toaster'], array_column($cards, 'name'));

        // Products already in the cart are never offered back.
        $this->assertEmpty(array_filter($cards, fn (array $card): bool => $card['id'] === $this->brokered->id));
    }

    public function test_product_pages_record_one_view_a_day_per_customer_and_ignore_crawlers(): void
    {
        $this->actingAs($this->buyer)->get(ProductSeo::path($this->own));
        $this->actingAs($this->buyer)->get(ProductSeo::path($this->own));
        $this->assertSame(1, DB::table('product_views')->count());

        $this->withHeader('User-Agent', 'Googlebot/2.1')->get(ProductSeo::path($this->brokered));
        $this->assertSame(1, DB::table('product_views')->count());
        $this->assertNotSame($this->buyer->id, DB::table('product_views')->value('viewer_key'), 'The account id is never stored.');
    }

    /** @return array<string, mixed> */
    private function pin(array $extra = []): array
    {
        return array_merge($this->form(), ['delivery_location_source' => 'gps', 'delivery_latitude' => '0.347612', 'delivery_longitude' => '32.582511', 'delivery_accuracy' => '40', 'delivery_confirmed' => '1'], $extra);
    }

    public function test_a_current_location_order_needs_only_a_landmark_and_saves_an_address_only_when_asked(): void
    {
        $this->fillCart();
        $here = $this->pin(['shipping_address' => '', 'shipping_city' => '']);

        // Saving needs words for the place: a position alone is not an address.
        $this->actingAs($this->buyer)->post('/checkout', [...$here, 'save_address' => '1'])->assertSessionHasErrors('delivery_note');
        $this->assertSame(0, DB::table('user_addresses')->where('user_id', $this->buyer->id)->count());

        // Not asked to save: the order is placed from the pin and the landmark, and the address book is untouched.
        $this->actingAs($this->buyer)->post('/checkout', [...$here, 'delivery_note' => 'Opposite the Shell station'])->assertRedirect();
        $this->assertSame(0, DB::table('user_addresses')->where('user_id', $this->buyer->id)->count());
        $this->assertSame('Opposite the Shell station', DB::table('orders')->value('shipping_address'));
    }

    public function test_a_current_location_order_is_saved_as_an_address_when_the_customer_ticks_save(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', [...$this->pin(['shipping_address' => '', 'shipping_city' => '']), 'delivery_note' => 'Near the market gate', 'save_address' => '1', 'idempotency_key' => 'zyxwvutsrqponm9876'])->assertRedirect();

        $this->assertSame('Near the market gate', DB::table('user_addresses')->where('user_id', $this->buyer->id)->value('address'));
    }

    public function test_a_confirmed_pin_is_the_orders_own_delivery_snapshot(): void
    {
        $this->fillCart();
        DB::table('customer_locations')->insert(['user_id' => $this->buyer->id, 'kind' => 'registration', 'latitude' => 1.1, 'longitude' => 30.1, 'district' => 'Gulu', 'resolution' => 'resolved', 'captured_at' => now()]);

        $this->actingAs($this->buyer)->post('/checkout', $this->pin(['delivery_note' => 'Blue gate, opposite the chapel']))->assertRedirect();

        $orders = DB::table('orders')->get();
        $this->assertCount(2, $orders);

        foreach ($orders as $order) {
            $this->assertSame('gps', $order->delivery_location_source);
            $this->assertEquals(0.34761, (float) $order->delivery_latitude);
            $this->assertEquals(32.58251, (float) $order->delivery_longitude);
            $this->assertSame(40, (int) $order->delivery_accuracy_m);
            $this->assertSame('Blue gate, opposite the chapel', $order->delivery_note);
            $this->assertNotNull($order->delivery_confirmed_at);
            // With no place-name service the district stays unknown: it is not borrowed from the registration snapshot.
            $this->assertNull($order->delivery_district);
        }
    }

    public function test_a_position_the_customer_did_not_confirm_is_refused_not_saved(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->pin(['delivery_confirmed' => '0']))->assertSessionHasErrors('delivery_confirmed');
        $this->assertSame(0, Order::query()->count());
    }

    public function test_typed_directions_are_kept_exactly_and_make_no_coordinates(): void
    {
        $this->fillCart();
        $note = "Behind Shell, Ntinda\nSecond floor — ask for Mary";
        $this->actingAs($this->buyer)->post('/checkout', $this->form() + ['delivery_location_source' => 'manual', 'delivery_note' => $note])->assertRedirect();

        foreach (DB::table('orders')->get() as $order) {
            $this->assertSame('manual', $order->delivery_location_source);
            $this->assertSame($note, $order->delivery_note);
            $this->assertNull($order->delivery_latitude);
            $this->assertNull($order->delivery_confirmed_at);
        }
    }

    public function test_typed_directions_must_not_be_empty(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->form() + ['delivery_location_source' => 'manual', 'delivery_note' => ''])->assertSessionHasErrors('delivery_note');
        $this->assertSame(0, Order::query()->count());
    }

    public function test_no_pin_records_no_delivery_location_and_borrows_nothing(): void
    {
        $this->fillCart();
        DB::table('customer_locations')->insert(['user_id' => $this->buyer->id, 'kind' => 'current', 'district' => 'Gulu', 'resolution' => 'resolved', 'captured_at' => now()]);
        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertRedirect();

        foreach (DB::table('orders')->get() as $order) {
            $this->assertNull($order->delivery_location_source);
            $this->assertNull($order->delivery_district);
        }
    }

    public function test_a_position_that_is_not_a_position_is_refused_before_anything_is_placed(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->pin(['delivery_latitude' => '95']))->assertSessionHasErrors('delivery_latitude');
        $this->assertSame(0, Order::query()->count());
    }

    public function test_the_responsible_supplier_gets_a_map_link_and_whatsapp_link_and_others_get_nothing(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->pin(['delivery_note' => 'Blue gate']))->assertRedirect();
        $order = Order::query()->where('seller_id', $this->own->seller_id)->firstOrFail();

        $supplier = User::query()->findOrFail($order->seller_id);
        $this->actingAs($supplier)->get('/orders/'.$order->id)->assertInertia(fn (Assert $page) => $page
            ->where('order.shipping.destination.kind', 'gps')
            ->where('order.shipping.destination.mapUrl', 'https://www.google.com/maps?q=0.34761,32.58251')
            ->where('order.shipping.destination.note', 'Blue gate')
            ->where('order.shipping.destination.whatsappUrl', 'https://wa.me/?text='.rawurlencode('Delivery for order '.$order->order_number.': https://www.google.com/maps?q=0.34761,32.58251'."\n".'Blue gate')));
        $this->actingAs($this->buyer)->get('/orders/'.$order->id)->assertInertia(fn (Assert $page) => $page->where('order.shipping.destination.kind', 'gps'));

        // Another trader cannot open the order, and so cannot see where it is going.
        $this->actingAs(User::query()->findOrFail($this->brokered->seller_id))->get('/orders/'.$order->id)->assertForbidden();
    }

    public function test_a_typed_destination_is_shared_as_text_only(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->form() + ['delivery_location_source' => 'manual', 'delivery_note' => 'Near the market, red door'])->assertRedirect();
        $order = Order::query()->where('seller_id', $this->own->seller_id)->firstOrFail();

        $this->actingAs(User::query()->findOrFail($order->seller_id))->get('/orders/'.$order->id)->assertInertia(fn (Assert $page) => $page
            ->where('order.shipping.destination.kind', 'manual')
            ->where('order.shipping.destination.mapUrl', null)
            ->where('order.shipping.destination.latitude', null)
            ->where('order.shipping.destination.text', 'Delivery for order '.$order->order_number.': Near the market, red door'));
    }

    public function test_changing_the_customers_general_location_never_changes_an_order_destination(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->pin())->assertRedirect();
        $before = DB::table('orders')->orderBy('id')->get(['id', 'delivery_latitude', 'delivery_longitude', 'delivery_note', 'delivery_confirmed_at', 'shipping_city'])->all();

        $this->actingAs($this->buyer)->withHeaders(['User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0'])->postJson('/location/device', ['latitude' => 2.5, 'longitude' => 31.5])->assertOk();
        $this->actingAs($this->buyer)->patch('/location', ['city' => 'Gulu']);

        $this->assertEquals($before, DB::table('orders')->orderBy('id')->get(['id', 'delivery_latitude', 'delivery_longitude', 'delivery_note', 'delivery_confirmed_at', 'shipping_city'])->all());
    }

    public function test_the_map_link_never_reaches_a_page_the_public_can_open(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->pin())->assertRedirect();
        $order = Order::query()->firstOrFail();

        auth()->logout();
        $this->get('/products/'.$order->product_id)->assertDontSee('google.com/maps');
        $this->get('/orders/'.$order->id)->assertRedirect(route('login'));
    }

    public function test_the_suppliers_order_list_carries_the_destination_only_for_their_own_orders(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->post('/checkout', $this->pin(['delivery_note' => 'Blue gate']))->assertRedirect();
        $ownOrder = Order::query()->where('seller_id', $this->own->seller_id)->firstOrFail();

        $mine = $this->actingAs(User::query()->findOrFail($this->own->seller_id))->getJson('/seller/centre/orders')->assertOk()->json();
        $row = collect($mine['orders'] ?? $mine['data'] ?? $mine)->firstWhere('id', $ownOrder->id);
        $this->assertSame('https://www.google.com/maps?q=0.34761,32.58251', $row['destination']['mapUrl']);

        $theirs = $this->actingAs(User::query()->findOrFail($this->brokered->seller_id))->getJson('/seller/centre/orders')->assertOk()->json();
        $this->assertNull(collect($theirs['orders'] ?? $theirs['data'] ?? $theirs)->firstWhere('id', $ownOrder->id));
    }

    public function test_using_the_current_location_is_enough_and_the_typed_address_is_optional(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', $this->pin(['shipping_address' => '', 'shipping_city' => '']))
            ->assertSessionHasNoErrors()->assertRedirect();

        foreach (DB::table('orders')->get() as $order) {
            $this->assertSame('gps', $order->delivery_location_source);
            $this->assertNotSame('', trim((string) $order->shipping_address), 'The order keeps a readable address line.');
            $this->assertNotSame('', trim((string) $order->shipping_city));
            $this->assertSame('+256 700 000000', $order->shipping_phone);
        }
    }

    public function test_written_directions_are_enough_without_a_typed_address(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', array_merge($this->form(), ['shipping_address' => '', 'shipping_city' => '', 'delivery_location_source' => 'manual', 'delivery_note' => 'Behind Shell, Ntinda']))
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->assertSame('Behind Shell, Ntinda', DB::table('orders')->value('shipping_address'));
    }

    public function test_a_phone_number_is_still_needed_even_with_a_location(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', $this->pin(['shipping_address' => '', 'shipping_city' => '', 'shipping_phone' => '']))
            ->assertSessionHasErrors('shipping_phone');
        $this->assertSame(0, Order::query()->count());
    }

    public function test_without_a_location_or_an_address_the_order_is_refused(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', array_merge($this->form(), ['shipping_address' => '', 'shipping_city' => '']))
            ->assertSessionHasErrors(['shipping_address', 'shipping_city']);
        $this->assertSame(0, Order::query()->count());
    }

    public function test_the_last_delivery_is_offered_again_so_nothing_is_asked_twice(): void
    {
        $this->fillCart();
        $this->actingAs($this->buyer)->get('/checkout')->assertInertia(fn (Assert $page) => $page->where('lastDelivery', null));

        $this->actingAs($this->buyer)->post('/checkout', $this->pin(['delivery_note' => 'Blue gate']))->assertRedirect();

        $this->actingAs($this->buyer)->get('/checkout')->assertInertia(fn (Assert $page) => $page
            ->where('lastDelivery.source', 'gps')
            ->where('lastDelivery.note', 'Blue gate')
            ->where('lastDelivery.phone', '+256 700 000000')
            ->where('defaults.phone', '+256 700 000000'));
    }
}
