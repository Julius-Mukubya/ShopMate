<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\BrokerProfile;
use App\Models\CartItem;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\PaymentGroup;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\Settlement;
use App\Models\User;
use App\Services\BrokerListingService;
use App\Services\CashCollectionService;
use App\Services\SettlementService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CashOnDeliveryTest extends TestCase
{
    use RefreshDatabase;

    private User $buyer;

    private User $shop;

    private User $broker;

    private Product $own;

    private Product $brokered;

    private BrokerListing $listing;

    protected function setUp(): void
    {
        parent::setUp();

        // Online payments are off, as in production today.
        config(['services.flutterwave.enabled' => false, 'services.flutterwave.secret_key' => '', 'marketplace.platform_fee_percent' => 5]);

        $this->shop = User::factory()->create(['role' => UserRole::Seller]);
        SellerProfile::query()->create(['user_id' => $this->shop->id, 'business_name' => 'Kampala Electronics']);
        $other = User::factory()->create(['role' => UserRole::Seller]);
        SellerProfile::query()->create(['user_id' => $other->id, 'business_name' => 'Ntinda Homeware']);
        $this->broker = User::factory()->create(['role' => UserRole::Broker]);
        BrokerProfile::forBroker($this->broker)->update(['display_name' => 'Smart Gadgets']);
        BrokerApplication::query()->create([
            'broker_id' => $this->broker->id, 'seller_id' => $this->shop->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00',
        ]);

        $this->own = $this->product($other, 'Cooking pot', '30000.00', 10);
        $this->brokered = $this->product($this->shop, 'Laptop', '100000.00', 10, ['broker_earning_model' => 'commission', 'broker_earning_percent' => '10.00']);
        $this->listing = app(BrokerListingService::class)->request($this->broker, $this->brokered, null);
        $this->buyer = User::factory()->create(['role' => UserRole::Customer]);
    }

    /** @param  array<string, mixed>  $extra */
    private function product(User $seller, string $name, string $price, int $stock, array $extra = []): Product
    {
        $product = $seller->products()->create(['name' => $name, 'category' => 'electronics', 'price' => $price, 'status' => ProductStatus::Approved]);
        $product->forceFill(['stock_quantity' => $stock, ...$extra])->save();

        return $this->complete($product);
    }

    private function fillCart(?User $buyer = null): void
    {
        $buyer ??= $this->buyer;
        CartItem::query()->create(['user_id' => $buyer->id, 'product_id' => $this->own->id, 'broker_listing_id' => null, 'quantity' => 2]);
        CartItem::query()->create(['user_id' => $buyer->id, 'product_id' => $this->brokered->id, 'broker_listing_id' => $this->listing->id, 'quantity' => 1]);
    }

    /** @return array<string, mixed> */
    private function form(string $key = 'abcdefghijklmnop1234'): array
    {
        return [
            'idempotency_key' => $key, 'delivery_option' => 'supplier', 'payment_method' => 'cod',
            'shipping_address' => 'Plot 14', 'shipping_city' => 'Kampala', 'shipping_phone' => '+256 700 000000',
        ];
    }

    private function place(?User $buyer = null, string $key = 'abcdefghijklmnop1234'): PaymentGroup
    {
        $this->actingAs($buyer ?? $this->buyer)->post('/checkout', $this->form($key));

        return PaymentGroup::query()->latest('id')->firstOrFail();
    }

    private function brokered(): Order
    {
        return Order::query()->where('broker_listing_id', $this->listing->id)->firstOrFail();
    }

    public function test_cash_on_delivery_is_the_only_working_method_and_the_others_say_so(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->get('/checkout')->assertInertia(fn (Assert $page) => $page
            ->where('paymentMethods.0.key', 'cod')
            ->where('paymentMethods.0.enabled', true)
            ->where('paymentMethods.1.key', 'mobile_money')
            ->where('paymentMethods.1.enabled', false)
            ->where('paymentMethods.1.note', 'Service not available')
            ->where('paymentMethods.2.key', 'card')
            ->where('paymentMethods.2.enabled', false)
            ->where('paymentMethods.2.note', 'Service not available'));
    }

    public function test_an_order_is_placed_and_confirmed_without_any_online_payment(): void
    {
        Http::fake();
        $this->fillCart();

        $group = $this->place();

        Http::assertNothingSent();
        $this->assertSame([PaymentGroup::CASH_ON_DELIVERY, 'cod', '160000.00'], [$group->status, $group->method, $group->amount]);
        $orders = Order::query()->where('payment_group_id', $group->id)->get();
        $this->assertCount(2, $orders);

        foreach ($orders as $order) {
            // Confirmed, but not paid: the two are separate.
            $this->assertSame([OrderStatus::Processing, PaymentStatus::Pending, 'cod'], [$order->status, $order->payment_status, $order->payment_method]);
            $this->assertNull($order->paid_at);
            $this->assertMatchesRegularExpression('/^ORD-/', $order->order_number);
        }

        $this->assertSame(0, CartItem::query()->count());
        $this->assertSame(0, LedgerEntry::query()->count(), 'Nothing is earned until the cash is collected.');
        $this->assertSame(0, Settlement::query()->count());
    }

    public function test_the_buyer_is_sent_to_a_confirmation_page_that_shows_what_to_pay(): void
    {
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertRedirect();
        $group = PaymentGroup::query()->firstOrFail();

        $this->actingAs($this->buyer)->get(route('checkout.confirmation', $group))->assertInertia(fn (Assert $page) => $page
            ->component('cart/confirmation')
            ->where('cashOnDelivery', true)
            ->where('paid', false)
            ->where('total', '160000.00')
            ->has('orders', 2)
            ->where('orders.1.deliveredBy', 'Kampala Electronics')
            ->missing('orders.0.earning'));

        $stranger = User::factory()->create(['role' => UserRole::Customer]);
        $this->actingAs($stranger)->get(route('checkout.confirmation', $group))->assertNotFound();
    }

    public function test_attribution_stock_and_amounts_are_kept(): void
    {
        $this->fillCart();
        $this->place();

        $order = $this->brokered();
        $this->assertSame(['Smart Gadgets', 'Kampala Electronics', $this->broker->id, $this->shop->id], [$order->broker_name, $order->shop_name, $order->broker_id, $order->seller_id]);
        $this->assertSame(['100000.00', '10000.00', '85000.00', 'commission'], [$order->gross_amount, $order->broker_earning_amount, $order->seller_net_amount, $order->broker_earning_model]);
        // The stock is taken for good: nothing is merely held and nothing can expire back into the shelf.
        $this->assertSame(8, (int) $this->own->refresh()->stock_quantity);
        $this->assertSame(9, (int) $this->brokered->refresh()->stock_quantity);
        $this->assertSame(0, $this->own->load(['variants', 'activeReservations'])->activeReservations->count());
    }

    public function test_the_shop_the_broker_and_the_customer_are_told(): void
    {
        $this->fillCart();
        $this->place();

        $number = $this->brokered()->order_number;
        $this->assertTrue($this->shop->notifications()->get()->contains(fn ($n) => str_contains($n->data['title'] ?? '', $number)));
        $this->assertTrue($this->broker->notifications()->get()->contains(fn ($n) => str_contains($n->data['title'] ?? '', $number)));
        $this->assertTrue($this->buyer->notifications()->get()->contains(fn ($n) => str_contains($n->data['message'] ?? '', 'cash when it is delivered')));
        $this->assertSame(1, $this->own->seller->notifications()->count());
    }

    public function test_sending_the_same_checkout_twice_makes_one_order_set(): void
    {
        $this->fillCart();

        $first = $this->place();
        $this->actingAs($this->buyer)->post('/checkout', $this->form())->assertRedirect(route('checkout.confirmation', $first));

        $this->assertSame(1, PaymentGroup::query()->count());
        $this->assertSame(2, Order::query()->count());
        $this->assertSame(8, (int) $this->own->refresh()->stock_quantity);
    }

    public function test_the_last_unit_goes_to_one_customer_only(): void
    {
        $this->own->forceFill(['stock_quantity' => 2])->save();
        $second = User::factory()->create(['role' => UserRole::Customer]);
        $this->fillCart();
        $this->fillCart($second);

        $this->place($this->buyer, 'first-key-0123456789');
        $this->actingAs($second)->post('/checkout', $this->form('second-key-012345678'))->assertSessionHasErrors('cart');

        $this->assertSame(0, (int) $this->own->refresh()->stock_quantity);
        $this->assertSame(2, Order::query()->count());
        $this->assertSame(0, Order::query()->where('buyer_id', $second->id)->count());
        $this->assertSame(2, CartItem::query()->where('user_id', $second->id)->count(), 'A refused checkout leaves the cart as it was.');
    }

    public function test_orders_waiting_for_an_online_payment_are_the_only_ones_an_expiry_may_cancel(): void
    {
        $this->fillCart();
        $this->place();

        $this->assertSame(0, Order::query()->awaitingOnlinePayment()->count());

        // An online order that really is waiting is still found.
        $waiting = $this->brokered()->replicate(['order_number', 'tx_ref', 'idempotency_key', 'payment_group_id']);
        $waiting->forceFill(['tx_ref' => 'flw-test-1', 'status' => OrderStatus::PendingPayment, 'payment_method' => 'online']);
        $waiting->save();
        $this->assertSame([$waiting->id], Order::query()->awaitingOnlinePayment()->pluck('id')->all());
    }

    public function test_the_shop_can_pack_and_deliver_before_the_cash_is_recorded(): void
    {
        $this->fillCart();
        $this->place();
        $order = $this->brokered();

        $this->actingAs($this->shop)->patch(route('seller.orders.update', $order), ['status' => 'shipped'])->assertSessionHasNoErrors();
        $this->assertSame([OrderStatus::Shipped, PaymentStatus::Pending], [$order->refresh()->status, $order->payment_status]);

        $this->actingAs($this->shop)->patch(route('seller.orders.update', $order), ['status' => 'delivered'])->assertSessionHasNoErrors();
        $this->assertSame([OrderStatus::Delivered, PaymentStatus::Pending], [$order->refresh()->status, $order->payment_status], 'Delivered is not paid.');
    }

    public function test_only_the_delivering_shop_or_finance_can_record_the_cash_and_only_once_it_is_delivered(): void
    {
        $this->fillCart();
        $this->place();
        $order = $this->brokered();
        $cash = app(CashCollectionService::class);

        // Not yet shipped, and shipped is still not delivered.
        $this->actingAs($this->shop)->post(route('seller.orders.cash-collected', $order))->assertSessionHasErrors('cash');
        $order->update(['status' => OrderStatus::Shipped]);
        $this->actingAs($this->shop)->post(route('seller.orders.cash-collected', $order))->assertSessionHasErrors('cash');
        $this->assertSame(PaymentStatus::Pending, $order->refresh()->payment_status);
        $order->update(['status' => OrderStatus::Delivered]);

        // The customer, the broker, another shop and support cannot.
        foreach ([$this->buyer, $this->broker, $this->own->seller] as $outsider) {
            $this->actingAs($outsider)->post(route('seller.orders.cash-collected', $order))->assertForbidden();
        }
        $support = User::factory()->create(['role' => UserRole::Support]);
        $this->assertFalse($cash->mayRecord($support, $order));
        $this->assertSame(PaymentStatus::Pending, $order->refresh()->payment_status);

        $this->actingAs($this->shop)->post(route('seller.orders.cash-collected', $order), ['note' => 'Paid to the rider'])->assertSessionHasNoErrors();

        $order->refresh();
        $this->assertSame(PaymentStatus::Successful, $order->payment_status);
        $this->assertSame([$this->shop->id, true], [$order->cash_collected_by, $order->paid_at !== null && $order->cash_collected_at !== null]);
        $event = $order->events()->where('type', 'payment_confirmed')->firstOrFail();
        $this->assertSame(['supplier', $this->shop->id], [$event->actor_type, $event->actor_id]);
        $this->assertSame('Cash collected: UGX 100000.00. Paid to the rider', $event->note);

        // The same financial records an online payment makes, with the amounts agreed at checkout.
        $this->assertEquals(85000, LedgerEntry::query()->where('order_id', $order->id)->where('entry_type', 'sale_earning')->sum('amount'));
        $this->assertEquals(10000, LedgerEntry::query()->where('order_id', $order->id)->where('entry_type', 'broker_earning')->sum('amount'));
        $this->assertSame('held', Settlement::query()->where('order_id', $order->id)->value('status'));

        // Never twice.
        $this->actingAs($this->shop)->post(route('seller.orders.cash-collected', $order))->assertSessionHasErrors('cash');
        $this->assertSame(3, LedgerEntry::query()->where('order_id', $order->id)->count());
    }

    public function test_finance_can_record_the_cash_and_it_is_in_the_admin_log(): void
    {
        $this->fillCart();
        $this->place();
        $order = $this->brokered();
        $order->update(['status' => OrderStatus::Delivered]);
        $finance = User::factory()->create(['role' => UserRole::Finance]);

        app(CashCollectionService::class)->record($order, $finance, 'Banked by the rider');

        $this->assertSame(PaymentStatus::Successful, $order->refresh()->payment_status);
        $this->assertDatabaseHas('admin_actions', ['action' => 'cash_collected_recorded', 'actor_id' => $finance->id, 'subject_type' => 'order', 'subject_id' => $order->id]);
        $this->assertSame('staff', $order->events()->where('type', 'payment_confirmed')->value('actor_type'));
        $this->assertSame(1, AdminAction::query()->where('action', 'cash_collected_recorded')->count());

        $this->expectException(ValidationException::class);
        app(CashCollectionService::class)->record($order, $finance);
    }

    public function test_a_collected_cash_settlement_stays_held_until_the_cash_rules_are_approved(): void
    {
        $this->fillCart();
        $this->place();
        $order = $this->brokered();
        $order->update(['status' => OrderStatus::Delivered]);
        app(CashCollectionService::class)->record($order, $this->shop);
        $settlement = Settlement::query()->where('order_id', $order->id)->firstOrFail();

        $this->assertStringContainsString('commission collection and broker payment policies', (string) app(SettlementService::class)->releaseBlock($settlement));

        // Online orders are not affected by this rule.
        $order->forceFill(['payment_method' => 'online'])->saveQuietly();
        $this->assertStringNotContainsString('commission collection and broker payment policies', (string) app(SettlementService::class)->releaseBlock($settlement->refresh()));
    }

    public function test_the_single_order_path_refuses_online_payment_while_it_is_off_when_it_is_asked_for(): void
    {
        Http::fake();
        $this->actingAs($this->buyer)->post(route('orders.checkout'), [
            'product_id' => $this->own->id, 'quantity' => 1, 'payment_method' => 'online',
            'shipping_address' => 'Plot 14', 'shipping_city' => 'Kampala', 'shipping_phone' => '+256 700 000000',
        ])->assertSessionHasErrors('payment_method');

        $this->assertSame(0, Order::query()->count());
        Http::assertNotSent(fn (Request $request): bool => true);
    }

    public function test_the_online_integration_still_works_when_it_is_switched_on(): void
    {
        config(['services.flutterwave.enabled' => true, 'services.flutterwave.secret_key' => 'FLWSECK_TEST-dummy', 'services.flutterwave.base_url' => 'https://api.flutterwave.com/v3', 'services.flutterwave.currency' => 'UGX']);
        Http::fake(['*' => Http::response(['status' => 'success', 'data' => ['link' => 'https://checkout.flutterwave.com/v3/hosted/pay/x']], 200)]);
        $this->fillCart();

        $this->actingAs($this->buyer)->post('/checkout', [...$this->form(), 'payment_method' => 'flutterwave'])->assertRedirect('https://checkout.flutterwave.com/v3/hosted/pay/x');

        $this->assertSame([OrderStatus::PendingPayment, 'online'], [Order::query()->first()->status, Order::query()->first()->payment_method]);
        $this->assertSame(2, Order::query()->awaitingOnlinePayment()->where('payment_group_id', PaymentGroup::query()->value('id'))->count());
    }

    public function test_the_seller_centre_lists_cash_to_collect_and_counts_cash_orders_as_work_to_do(): void
    {
        $this->fillCart();
        $this->place();
        $order = $this->brokered();

        $json = $this->actingAs($this->shop)->getJson('/seller/centre/orders?filter=todo')->assertOk()->json();
        $this->assertSame([$order->order_number], array_column($json['orders'], 'orderNumber'));
        $this->assertSame('cod', $json['orders'][0]['paymentMethod']);
        $this->assertEquals(100000, $json['orders'][0]['cashDue']);
        $this->assertFalse($json['orders'][0]['canRecordCash']);
        $this->assertSame(0, $json['counts']['unpaid'], 'Cash on delivery is not "waiting for payment".');

        $order->update(['status' => OrderStatus::Shipped]);
        $json = $this->actingAs($this->shop)->getJson('/seller/centre/orders?filter=cash')->assertOk()->json();
        $this->assertSame([false], array_column($json['orders'], 'canRecordCash'), 'Shipped is not delivered.');

        $order->update(['status' => OrderStatus::Delivered]);
        $json = $this->actingAs($this->shop)->getJson('/seller/centre/orders?filter=cash')->assertOk()->json();
        $this->assertSame([true], array_column($json['orders'], 'canRecordCash'));
    }
}
