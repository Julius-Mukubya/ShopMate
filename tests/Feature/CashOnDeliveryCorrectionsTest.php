<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Http\Controllers\FlutterwaveController;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\BrokerProfile;
use App\Models\CartItem;
use App\Models\InventoryMovement;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\PaymentGroup;
use App\Models\Payout;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\StockReservation;
use App\Models\User;
use App\Services\BrokerListingService;
use App\Services\CashCollectionService;
use App\Services\CashReminderService;
use App\Services\CodCancellationService;
use App\Services\FlutterwaveService;
use App\Services\InventoryService;
use App\Services\LedgerService;
use App\Services\PayoutService;
use App\Support\AdminCentre\Sections\FinanceOverviewSection;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/**
 * The corrections to cash on delivery: stock coming back once, cash recorded only at delivery,
 * quiet reminders, Buy Now through the same service as the cart, and no balance for money Aire never received.
 */
class CashOnDeliveryCorrectionsTest extends TestCase
{
    use RefreshDatabase;

    private User $buyer;

    private User $shop;

    private User $broker;

    private Product $product;

    private BrokerListing $listing;

    protected function setUp(): void
    {
        parent::setUp();

        config(['services.flutterwave.enabled' => false, 'services.flutterwave.secret_key' => '', 'marketplace.platform_fee_percent' => 5, 'marketplace.cod_settlements_approved' => false]);

        $this->shop = User::factory()->create(['role' => UserRole::Seller]);
        SellerProfile::query()->create(['user_id' => $this->shop->id, 'business_name' => 'Kampala Electronics']);
        $this->broker = User::factory()->create(['role' => UserRole::Broker]);
        BrokerProfile::forBroker($this->broker)->update(['display_name' => 'Smart Gadgets']);
        BrokerApplication::query()->create([
            'broker_id' => $this->broker->id, 'seller_id' => $this->shop->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00',
        ]);

        $product = $this->shop->products()->create(['name' => 'Laptop', 'category' => 'electronics', 'price' => '100000.00', 'status' => ProductStatus::Approved]);
        $product->forceFill(['stock_quantity' => 10, 'broker_earning_model' => 'commission', 'broker_earning_percent' => '10.00'])->save();
        $this->product = $this->complete($product);
        $this->listing = app(BrokerListingService::class)->request($this->broker, $this->product, null);
        $this->buyer = User::factory()->create(['role' => UserRole::Customer]);
    }

    /** @return array<string, mixed> */
    private function delivery(string $key = 'abcdefghijklmnop1234'): array
    {
        return ['idempotency_key' => $key, 'shipping_address' => 'Plot 14', 'shipping_city' => 'Kampala', 'shipping_phone' => '+256 700 000000'];
    }

    /** A cash order of `$quantity` laptops, placed through the cart. */
    private function order(int $quantity = 2, string $key = 'abcdefghijklmnop1234', ?User $buyer = null): Order
    {
        $buyer ??= $this->buyer;
        CartItem::query()->create(['user_id' => $buyer->id, 'product_id' => $this->product->id, 'broker_listing_id' => $this->listing->id, 'quantity' => $quantity]);
        $this->actingAs($buyer)->post('/checkout', [...$this->delivery($key), 'delivery_option' => 'supplier', 'payment_method' => 'cod']);

        return Order::query()->latest('id')->firstOrFail();
    }

    private function stock(): int
    {
        return (int) $this->product->refresh()->stock_quantity;
    }

    private function ship(Order $order): void
    {
        $this->actingAs($this->shop)->patch(route('seller.orders.update', $order), ['status' => 'shipped'])->assertSessionHasNoErrors();
    }

    private function deliver(Order $order): void
    {
        if ($order->refresh()->status === OrderStatus::Processing) {
            $this->ship($order);
        }

        $this->actingAs($this->shop)->patch(route('seller.orders.update', $order), ['status' => 'delivered'])->assertSessionHasNoErrors();
    }

    // ---- 1. Stock comes back once, and every movement is recorded -------------------------------------------------

    public function test_cancelling_before_dispatch_puts_the_stock_back_once_and_records_it(): void
    {
        $order = $this->order(2);
        $this->assertSame(8, $this->stock());

        $this->actingAs($this->buyer)->post(route('orders.cancel', $order), ['reason' => 'Changed my mind'])->assertSessionHasNoErrors();

        $order->refresh();
        $this->assertSame([OrderStatus::Cancelled, PaymentStatus::Pending, CodCancellationService::RESTORED], [$order->status, $order->payment_status, $order->stock_return_status]);
        $this->assertSame([10, $this->buyer->id], [$this->stock(), $order->stock_restored_by]);
        $this->assertSame(StockReservation::RESTORED, StockReservation::query()->where('order_id', $order->id)->value('status'));

        $movements = InventoryMovement::query()->where('order_id', $order->id)->orderBy('id')->get(['type', 'quantity', 'balance_after']);
        $this->assertSame([['sale', -2, 8], ['cod_return', 2, 10]], $movements->map(fn ($m): array => [$m->type, $m->quantity, $m->balance_after])->all());
        $this->assertSame('cancelled', $order->events()->reorder('id', 'desc')->value('type'));
        $this->assertSame('failed', $order->delivery?->status ?? 'failed');

        // A second try, from the customer, the shop or staff, changes nothing.
        $this->actingAs($this->buyer)->post(route('orders.cancel', $order))->assertSessionHasErrors('cancel');
        $this->actingAs($this->shop)->post(route('seller.orders.cancel', $order))->assertSessionHasErrors('cancel');
        $this->assertSame(10, $this->stock());
        $this->assertSame(1, InventoryMovement::query()->where('order_id', $order->id)->where('type', 'cod_return')->count());
    }

    public function test_a_dispatched_order_gets_its_stock_back_only_after_the_return_is_confirmed(): void
    {
        $order = $this->order(3);
        $this->ship($order);

        // The customer can no longer cancel it; the shop must say why.
        $this->actingAs($this->buyer)->post(route('orders.cancel', $order))->assertSessionHasErrors('cancel');
        $this->actingAs($this->shop)->post(route('seller.orders.cancel', $order))->assertSessionHasErrors('reason');
        $this->assertSame(OrderStatus::Shipped, $order->refresh()->status);

        $this->actingAs($this->shop)->post(route('seller.orders.cancel', $order), ['reason' => 'Customer refused at the door'])->assertSessionHasNoErrors();

        $order->refresh();
        $this->assertSame([OrderStatus::Cancelled, CodCancellationService::AWAITING_RETURN, 7], [$order->status, $order->stock_return_status, $this->stock()], 'The goods are not back yet.');
        $this->assertSame(StockReservation::COMMITTED, StockReservation::query()->where('order_id', $order->id)->value('status'));
        $this->assertSame('failed', $order->delivery()->value('status'));
        $this->assertSame(0, InventoryMovement::query()->where('order_id', $order->id)->where('type', 'cod_return')->count());

        // Not the customer, the broker or another shop; and not before it is waiting.
        $other = User::factory()->create(['role' => UserRole::Seller]);
        foreach ([$this->buyer, $this->broker, $other] as $outsider) {
            $this->actingAs($outsider)->post(route('seller.orders.return-confirmed', $order))->assertForbidden();
        }
        $this->assertSame(7, $this->stock());

        $this->actingAs($this->shop)->post(route('seller.orders.return-confirmed', $order), ['note' => 'Box intact'])->assertSessionHasNoErrors();

        $order->refresh();
        $this->assertSame([CodCancellationService::RESTORED, 10, $this->shop->id], [$order->stock_return_status, $this->stock(), $order->stock_restored_by]);
        $this->assertNotNull($order->stock_restored_at);
        $movement = InventoryMovement::query()->where('order_id', $order->id)->where('type', 'cod_return')->firstOrFail();
        $this->assertSame([3, 10, $this->shop->id], [$movement->quantity, $movement->balance_after, $movement->actor_id]);
        $this->assertStringContainsString('Box intact', (string) $movement->note);

        // Confirming again, from the page or the service, never adds more.
        $this->actingAs($this->shop)->post(route('seller.orders.return-confirmed', $order))->assertSessionHasErrors('return');
        try {
            app(CodCancellationService::class)->confirmReturn($order, $this->shop);
            $this->fail('A second confirmation must be refused.');
        } catch (ValidationException) {
            // Expected.
        }
        $this->assertSame(10, $this->stock());
        $this->assertSame(1, InventoryMovement::query()->where('order_id', $order->id)->where('type', 'cod_return')->count());
    }

    public function test_the_stock_of_one_order_cannot_be_restored_twice_by_the_inventory_service(): void
    {
        $order = $this->order(2);

        $inventory = app(InventoryService::class);
        $this->assertTrue($inventory->restore($order, 'first'));
        $this->assertFalse($inventory->restore($order, 'again'));
        $this->assertSame(10, $this->stock());
    }

    public function test_a_paid_or_delivered_order_cannot_be_cancelled_and_other_roles_cannot_cancel_it(): void
    {
        $order = $this->order(1);
        $this->deliver($order);

        $this->actingAs($this->shop)->post(route('seller.orders.cancel', $order), ['reason' => 'Too late now'])->assertSessionHasErrors('cancel');

        app(CashCollectionService::class)->record($order, $this->shop);
        $this->actingAs($this->shop)->post(route('seller.orders.cancel', $order), ['reason' => 'Too late now'])->assertSessionHasErrors('cancel');
        $this->assertSame([OrderStatus::Delivered, 9], [$order->refresh()->status, $this->stock()]);

        // A stranger can neither cancel nor see the page that does.
        $second = $this->order(1, 'zyxwvutsrqponmlk9876');
        $stranger = User::factory()->create(['role' => UserRole::Customer]);
        $this->actingAs($stranger)->post(route('orders.cancel', $second))->assertForbidden();
        $this->assertSame(OrderStatus::Processing, $second->refresh()->status);
    }

    public function test_an_order_that_needed_attention_never_took_stock_so_none_is_put_back(): void
    {
        $order = $this->order(2);
        $order->forceFill(['status' => OrderStatus::NeedsAttention])->saveQuietly();
        StockReservation::query()->where('order_id', $order->id)->update(['status' => StockReservation::RELEASED]);
        $this->product->forceFill(['stock_quantity' => 8])->saveQuietly();

        $this->actingAs($this->shop)->post(route('seller.orders.cancel', $order))->assertSessionHasNoErrors();

        $this->assertSame([OrderStatus::Cancelled, CodCancellationService::NOT_TAKEN, 8], [$order->refresh()->status, $order->stock_return_status, $this->stock()]);
    }

    public function test_staff_can_cancel_and_confirm_a_return_and_it_is_in_the_admin_log(): void
    {
        $order = $this->order(1);
        $this->ship($order);
        $operations = User::factory()->create(['role' => UserRole::Operations]);

        app(CodCancellationService::class)->cancel($order, $operations, 'Courier lost the parcel');
        app(CodCancellationService::class)->confirmReturn($order, $operations, 'Found and returned');

        $this->assertSame([CodCancellationService::RESTORED, 10], [$order->refresh()->stock_return_status, $this->stock()]);
        $this->assertDatabaseHas('admin_actions', ['action' => 'cod_order_cancelled', 'actor_id' => $operations->id, 'subject_id' => $order->id]);
        $this->assertDatabaseHas('admin_actions', ['action' => 'cod_return_confirmed', 'actor_id' => $operations->id, 'subject_id' => $order->id]);
    }

    // ---- 2. Cash only at delivery ----------------------------------------------------------------------------------

    public function test_cash_cannot_be_recorded_until_the_order_is_delivered(): void
    {
        $order = $this->order(1);
        $cash = app(CashCollectionService::class);

        $this->assertNotNull($cash->block($order));
        $this->ship($order);
        $this->assertSame('Cash can be recorded only once the order has been delivered.', $cash->block($order->refresh()));
        $this->actingAs($this->shop)->post(route('seller.orders.cash-collected', $order))->assertSessionHasErrors('cash');

        $this->deliver($order);
        $this->assertNull($cash->block($order->refresh()));
        $this->actingAs($this->shop)->post(route('seller.orders.cash-collected', $order))->assertSessionHasNoErrors();
        $this->assertSame(PaymentStatus::Successful, $order->refresh()->payment_status);
    }

    // ---- 3. Reminders ----------------------------------------------------------------------------------------------

    private function reminders(User $shop): int
    {
        return $shop->notifications()->get()->filter(fn ($n) => str_contains($n->data['title'] ?? '', 'Record the cash'))->count();
    }

    public function test_a_delivered_order_without_recorded_cash_is_reminded_quietly_and_never_twice_at_once(): void
    {
        $order = $this->order(1);
        $this->ship($order);
        $service = app(CashReminderService::class);

        // Shipped is not delivered: nothing to remind about.
        $base = now();
        Carbon::setTestNow($base->copy()->addDays(10));
        $this->assertSame(0, $service->run());

        Carbon::setTestNow($base);
        $this->deliver($order);

        // Too soon.
        $this->assertSame(0, $service->run());

        // After a day: one reminder, and running again straight away adds none.
        Carbon::setTestNow($base->copy()->addHours(25));
        $this->assertSame(1, $service->run());
        $this->assertSame(0, $service->run());
        $this->assertSame(1, $this->reminders($this->shop));

        // Not again before three days have passed, then once more, and no more than three in all.
        Carbon::setTestNow($base->copy()->addHours(25 + 48));
        $this->assertSame(0, $service->run());
        Carbon::setTestNow($base->copy()->addHours(25 + 73));
        $this->assertSame(1, $service->run());
        Carbon::setTestNow($base->copy()->addHours(25 + 73 + 73));
        $this->assertSame(1, $service->run());
        Carbon::setTestNow($base->copy()->addDays(60));
        $this->assertSame(0, $service->run());
        $this->assertSame([3, 3], [$order->refresh()->cash_reminder_count, $this->reminders($this->shop)]);
        Carbon::setTestNow();
    }

    public function test_reminders_stop_once_the_cash_is_recorded_or_the_order_is_cancelled_and_are_one_notice_per_shop(): void
    {
        $first = $this->order(1);
        $second = $this->order(1, 'zyxwvutsrqponmlk9876');
        $third = $this->order(1, 'qwertyuiopasdfgh1234');
        foreach ([$first, $second, $third] as $order) {
            $this->deliver($order);
        }

        app(CashCollectionService::class)->record($first, $this->shop);
        Carbon::setTestNow(now()->addHours(25));

        $this->assertSame(2, app(CashReminderService::class)->run());
        Carbon::setTestNow();
        $this->assertSame(1, $this->reminders($this->shop), 'One notice lists both orders.');
        $notice = $this->shop->notifications()->get()->first(fn ($n) => str_contains($n->data['title'] ?? '', 'Record the cash'));
        $this->assertStringContainsString($second->order_number, $notice->data['message']);
        $this->assertStringContainsString($third->order_number, $notice->data['message']);
        $this->assertStringNotContainsString($first->order_number, $notice->data['message']);

        // Nobody but the shop is reminded.
        $this->assertSame(0, $this->reminders($this->buyer));
        $this->assertSame(0, $this->reminders($this->broker));
    }

    public function test_the_reminder_command_runs_and_is_scheduled(): void
    {
        $this->artisan('shopmate:remind-cash-collection')->expectsOutput('Reminded about 0 order(s).')->assertSuccessful();

        $this->assertTrue(collect(app(Schedule::class)->events())
            ->contains(fn ($event): bool => str_contains((string) $event->command, 'shopmate:remind-cash-collection')));
    }

    // ---- 4. Buy Now and the cart share one service ------------------------------------------------------------------

    public function test_buy_now_places_a_cash_order_through_the_same_service_and_leaves_the_cart_alone(): void
    {
        $other = $this->shop->products()->create(['name' => 'Cable', 'category' => 'electronics', 'price' => '5000.00', 'status' => ProductStatus::Approved]);
        $other->forceFill(['stock_quantity' => 5])->save();
        $this->complete($other);
        $kept = CartItem::query()->create(['user_id' => $this->buyer->id, 'product_id' => $other->id, 'broker_listing_id' => null, 'quantity' => 1]);
        Http::fake();

        $response = $this->actingAs($this->buyer)->post(route('orders.checkout'), [
            ...$this->delivery(), 'product_id' => $this->product->id, 'broker_listing_id' => $this->listing->id, 'quantity' => 2, 'payment_method' => 'cod',
        ]);

        $group = PaymentGroup::query()->firstOrFail();
        $response->assertRedirect(route('checkout.confirmation', $group));
        $order = Order::query()->firstOrFail();
        $this->assertSame(['cod', 'cod', OrderStatus::Processing, PaymentStatus::Pending, $group->id, $this->broker->id, 200000.0], [
            $group->method, $order->payment_method, $order->status, $order->payment_status, $order->payment_group_id, $order->broker_id, (float) $order->gross_amount,
        ]);
        $this->assertSame(8, $this->stock());
        $this->assertSame(1, CartItem::query()->whereKey($kept->id)->count(), 'Buy Now does not empty the cart.');
        $this->assertTrue($this->shop->notifications()->get()->contains(fn ($n) => str_contains($n->data['title'] ?? '', $order->order_number)));
        $this->assertTrue($this->broker->notifications()->get()->contains(fn ($n) => str_contains($n->data['title'] ?? '', $order->order_number)));
        $this->assertStringStartsWith('ORD-', $order->order_number);
        Http::assertNothingSent();

        // The same tap sent twice is one order.
        $this->actingAs($this->buyer)->post(route('orders.checkout'), [
            ...$this->delivery(), 'product_id' => $this->product->id, 'broker_listing_id' => $this->listing->id, 'quantity' => 2, 'payment_method' => 'cod',
        ])->assertRedirect(route('checkout.confirmation', $group));
        $this->assertSame([1, 8], [Order::query()->count(), $this->stock()]);
    }

    public function test_buy_now_defaults_to_cash_on_delivery_while_online_payment_is_off_and_cannot_oversell(): void
    {
        $this->actingAs($this->buyer)->post(route('orders.checkout'), [...$this->delivery(), 'product_id' => $this->product->id, 'quantity' => 11])->assertSessionHasErrors('cart');
        $this->assertSame(0, Order::query()->count());

        $this->actingAs($this->buyer)->post(route('orders.checkout'), [...$this->delivery('lmnopqrstuvwxyz0123'), 'product_id' => $this->product->id, 'quantity' => 10])->assertSessionHasNoErrors();
        $this->assertSame(['cod', 0], [Order::query()->firstOrFail()->payment_method, $this->stock()]);

        $this->actingAs($this->buyer)->post(route('orders.checkout'), [...$this->delivery('abcdefghijklmnop5555'), 'product_id' => $this->product->id, 'quantity' => 1])->assertSessionHasErrors('cart');
        $this->assertSame(1, Order::query()->count());
    }

    public function test_buy_now_still_pays_online_when_the_gateway_is_on_and_asked_for(): void
    {
        config(['services.flutterwave.enabled' => true, 'services.flutterwave.secret_key' => 'FLWSECK_TEST-x', 'services.flutterwave.public_key' => 'FLWPUBK_TEST-x']);
        Http::fake(['api.flutterwave.com/*' => Http::response(['status' => 'success', 'data' => ['link' => 'https://checkout.flutterwave.com/v3/hosted/pay/x']])]);

        $this->actingAs($this->buyer)->post(route('orders.checkout'), [...$this->delivery(), 'product_id' => $this->product->id, 'quantity' => 1, 'payment_method' => 'online'])
            ->assertRedirect('https://checkout.flutterwave.com/v3/hosted/pay/x');
        $this->assertSame(['online', OrderStatus::PendingPayment], [Order::query()->firstOrFail()->payment_method, Order::query()->firstOrFail()->status]);
    }

    // ---- 5 & 6. Cash is not Aire's money ---------------------------------------------------------------------------

    private function collectedOrder(): Order
    {
        $order = $this->order(2);
        $this->deliver($order);
        app(CashCollectionService::class)->record($order, $this->shop);

        return $order->refresh();
    }

    public function test_collected_cash_creates_no_earned_available_or_payable_balance_and_is_shown_apart(): void
    {
        $order = $this->collectedOrder();

        // The ledger still records the sale, as before.
        $this->assertGreaterThan(0, LedgerEntry::query()->where('order_id', $order->id)->count());

        $shop = app(LedgerService::class)->balance($this->shop);
        $this->assertSame(['0.00', '0.00', '0.00', '0.00', '200000.00'], [$shop['earned'], $shop['available'], $shop['payable'], $shop['paid'], $shop['cash_collected']]);
        $this->assertSame('170000.00', $shop['cod_on_hold']);

        $broker = app(LedgerService::class)->balance($this->broker);
        $this->assertSame(['0.00', '0.00', '0.00', '0.00', '20000.00'], [$broker['earned'], $broker['available'], $broker['payable'], $broker['cash_collected'], $broker['cod_on_hold']]);
    }

    public function test_even_if_an_entry_were_marked_available_cash_orders_are_never_payable_or_paid_out(): void
    {
        config(['marketplace.payouts_enabled' => true]);
        $order = $this->collectedOrder();

        // Worst case: something marked the entries available. The balance and the payout must still ignore them.
        LedgerEntry::query()->where('order_id', $order->id)->whereNull('available_at')->get()->each(fn (LedgerEntry $e) => $e->update(['available_at' => now()->subDay()]));

        $this->assertSame(['0.00', '0.00'], [app(LedgerService::class)->balance($this->shop)['available'], app(LedgerService::class)->balance($this->shop)['payable']]);

        try {
            app(PayoutService::class)->request($this->shop, 1000, 'mobile_money');
            $this->fail('A payout of cash Aire has not received must be refused.');
        } catch (ValidationException $exception) {
            $this->assertArrayHasKey('amount', $exception->errors());
        }

        $payout = Payout::query()->create(['user_id' => $this->shop->id, 'amount' => '170000.00', 'method' => 'mobile_money', 'status' => 'pending']);
        $finance = User::factory()->create(['role' => UserRole::Finance]);
        try {
            app(PayoutService::class)->markPaid($payout, $finance, 'REF-1', 'Should not happen');
            $this->fail('A payout must not be paid from cash orders.');
        } catch (ValidationException) {
            // Expected.
        }
        $this->assertSame('pending', $payout->refresh()->status);
        $this->assertSame(0, DB::table('payout_items')->count());
    }

    public function test_the_same_money_counts_once_its_policies_are_approved_and_never_before(): void
    {
        $order = $this->collectedOrder();
        LedgerEntry::query()->where('order_id', $order->id)->whereNull('available_at')->get()->each(fn (LedgerEntry $e) => $e->update(['available_at' => now()->subDay()]));
        $this->assertSame('0.00', app(LedgerService::class)->balance($this->shop)['payable']);

        config(['marketplace.cod_settlements_approved' => true]);

        $shop = app(LedgerService::class)->balance($this->shop);
        $this->assertSame(['170000.00', '170000.00', '0.00'], [$shop['earned'], $shop['payable'], $shop['cod_on_hold']]);
    }

    public function test_the_finance_overview_separates_supplier_cash_from_money_aire_holds(): void
    {
        $this->collectedOrder();
        $finance = User::factory()->create(['role' => UserRole::Finance]);

        $summary = collect((new FinanceOverviewSection)->summary($finance))->mapWithKeys(fn (array $row): array => [$row['label'] => $row['value']]);

        $this->assertSame(0.0, $summary['Held in settlements'], 'Cash orders are not money Aire holds.');
        $this->assertSame(0.0, $summary['Owed to sellers and brokers']);
        $this->assertSame(0.0, $summary['Platform earnings']);
        $this->assertSame(0.0, $summary['Received']);
        $this->assertSame(200000.0, $summary['Cash collected by suppliers (not held by Aire)']);
        $this->assertSame(10000.0, $summary['Commission to collect on cash orders (policy pending)']);
        $this->assertSame(190000.0, $summary['Cash order earnings on hold (policy pending)']);
    }

    public function test_the_supplier_finances_screen_separates_cash_from_earnings(): void
    {
        $this->collectedOrder();

        $json = $this->actingAs($this->shop)->getJson('/seller/centre/finances')->assertOk()->json();

        $this->assertSame(['0.00', '0.00', '200000.00', '170000.00'], [$json['balance']['earned'], $json['balance']['payable'], $json['balance']['cash_collected'], $json['balance']['cod_on_hold']]);
        $this->assertSame([true], array_values(array_unique(array_column($json['entries'], 'cash'))));
        $this->assertEquals([['status' => 'held', 'cash' => true, 'orders' => 1, 'amount' => 170000]], $json['settlements']);
    }

    public function test_flutterwave_stays_in_place_but_switched_off(): void
    {
        $this->assertFalse(app(FlutterwaveService::class)->isEnabled());
        $this->assertTrue(class_exists(FlutterwaveController::class));
        $this->assertTrue(Route::has('payments.flutterwave.callback'));
        $this->assertTrue(Route::has('webhooks.flutterwave'));
    }
}
