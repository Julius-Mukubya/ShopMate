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
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Services\BrokerListingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BrokerCommissionCheckoutTest extends TestCase
{
    use RefreshDatabase;

    private function setUpPayments(): void
    {
        config([
            'services.flutterwave.secret_key' => 'FLWSECK_TEST-dummy', 'services.flutterwave.webhook_secret_hash' => 'h',
            'services.flutterwave.base_url' => 'https://api.flutterwave.com/v3', 'services.flutterwave.currency' => 'UGX',
            'marketplace.platform_fee_percent' => 5,
        ]);

        Http::fake(function ($request) {
            if (str_ends_with($request->url(), '/payments')) {
                return Http::response(['status' => 'success', 'data' => ['link' => 'https://checkout.flutterwave.com/v3/hosted/pay/x']], 200);
            }

            $order = Order::query()->firstOrFail();

            return Http::response(['status' => 'success', 'data' => [
                'id' => 777, 'status' => 'successful', 'currency' => 'UGX', 'amount' => (float) $order->gross_amount, 'tx_ref' => $order->tx_ref,
            ]], 200);
        });
    }

    /** @return array{User, User, BrokerListing, Product} */
    private function world(string $model, string $percent): array
    {
        $supplier = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Owner']);
        SellerProfile::query()->create(['user_id' => $supplier->id, 'business_name' => 'Kampala Electronics']);
        $broker = User::factory()->create(['role' => UserRole::Broker, 'name' => 'Owner B']);
        BrokerProfile::forBroker($broker)->update(['display_name' => 'Smart Gadgets']);
        BrokerApplication::query()->create([
            'broker_id' => $broker->id, 'seller_id' => $supplier->id, 'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Markup, 'commission_rate' => '0.00', 'max_markup_percent' => '15.00',
        ]);
        $product = $supplier->products()->create(['name' => 'Laptop', 'category' => 'electronics', 'price' => '100000.00', 'status' => ProductStatus::Approved]);
        $product->forceFill(['broker_earning_model' => $model, 'broker_earning_percent' => $percent, 'stock_quantity' => 10])->save();
        $this->complete($product);
        $listing = app(BrokerListingService::class)->request($broker, $product, $model === 'markup' ? 10 : null);

        return [$supplier, $broker, $listing, $product];
    }

    private function checkout(User $buyer, $listing, $product, int $quantity = 2): Order
    {
        $this->actingAs($buyer)->post(route('orders.checkout'), [
            'product_id' => $product->id, 'broker_listing_id' => $listing->id, 'quantity' => $quantity,
            'shipping_address' => 'Plot 14', 'shipping_city' => 'Kampala', 'shipping_phone' => '+256 700 000000',
        ])->assertRedirect('https://checkout.flutterwave.com/v3/hosted/pay/x');

        return Order::query()->latest('id')->firstOrFail();
    }

    private function pay(User $buyer, Order $order): Order
    {
        $this->actingAs($buyer)->get(route('payments.flutterwave.callback', ['status' => 'successful', 'tx_ref' => $order->tx_ref, 'transaction_id' => '777']));

        return $order->refresh();
    }

    public function test_a_commission_order_keeps_the_suppliers_price_and_records_the_agreed_terms(): void
    {
        $this->setUpPayments();
        [$supplier, $broker, $listing, $product] = $this->world('commission', '10.00');
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        $order = $this->checkout($buyer, $listing, $product);

        $this->assertSame(['100000.00', '200000.00', '10000.00', '20000.00', '170000.00'], [$order->unit_price, $order->gross_amount, $order->platform_fee_amount, $order->broker_earning_amount, $order->seller_net_amount]);
        $this->assertSame(['commission', '10.00', null, 'Smart Gadgets', 'Kampala Electronics'], [$order->broker_earning_model, $order->broker_commission_percent, $order->broker_markup_percent, $order->broker_name, $order->shop_name]);
        $this->assertSame($broker->id, $order->broker_id);

        // The supplier later changes the terms; the sold order keeps what was agreed.
        $product->forceFill(['broker_earning_model' => 'markup', 'broker_earning_percent' => '15.00'])->save();
        $this->assertSame(['commission', '10.00', '20000.00'], [$order->refresh()->broker_earning_model, $order->broker_commission_percent, $order->broker_earning_amount]);

        // Paid, the ledger records the same agreed commission and the supplier's amount.
        $this->pay($buyer, $order);
        $this->assertEquals(20000, LedgerEntry::query()->where('order_id', $order->id)->where('entry_type', 'broker_earning')->sum('amount'));
        $this->assertEquals(170000, LedgerEntry::query()->where('order_id', $order->id)->where('entry_type', 'sale_earning')->sum('amount'));
    }

    public function test_a_paid_order_is_confirmed_with_both_business_names_and_an_unpaid_one_is_not(): void
    {
        $this->setUpPayments();
        [, , $listing, $product] = $this->world('commission', '10.00');
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        $order = $this->checkout($buyer, $listing, $product);
        $this->assertNull($order->confirmationMessage());
        $this->assertSame(0, $buyer->notifications()->count());

        $order = $this->pay($buyer, $order);

        $this->assertSame(PaymentStatus::Successful, $order->payment_status);
        $this->assertSame(
            'Your order has been confirmed. Thank you for shopping with Smart Gadgets. Your delivery will be fulfilled by Kampala Electronics.',
            $order->confirmationMessage(),
        );
        $this->assertSame($order->confirmationMessage(), $buyer->notifications()->first()->data['message']);

        $this->actingAs($buyer)->get("/orders/{$order->id}")->assertInertia(fn (Assert $page) => $page
            ->where('order.confirmation', $order->confirmationMessage())
            ->where('order.trader', 'Smart Gadgets')
            ->where('order.fulfilledBy', 'Kampala Electronics'));
        $this->actingAs($buyer)->get('/orders')->assertInertia(fn (Assert $page) => $page
            ->where('orders.0.traderName', 'Smart Gadgets')
            ->where('orders.0.sellerName', 'Kampala Electronics'));

        $order->forceFill(['status' => OrderStatus::Cancelled])->save();
        $this->assertNull($order->refresh()->confirmationMessage());
    }

    public function test_a_listing_that_stops_being_sellable_cannot_be_bought_and_nobody_else_is_substituted(): void
    {
        $this->setUpPayments();
        [$supplier, , $listing, $product] = $this->world('commission', '10.00');
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        // The supplier changes the commission: the old listing stops until the broker accepts.
        $product->forceFill(['broker_earning_percent' => '12.00'])->save();

        $this->actingAs($buyer)->post(route('orders.checkout'), [
            'product_id' => $product->id, 'broker_listing_id' => $listing->id, 'quantity' => 1,
            'shipping_address' => 'Plot 14', 'shipping_city' => 'Kampala', 'shipping_phone' => '+256 700 000000',
        ])->assertSessionHasErrors('broker_listing_id');
        $this->assertSame(0, Order::query()->count());

        $this->actingAs($buyer)->get("/product/{$product->id}?brokerListingId={$listing->id}")
            ->assertInertia(fn (Assert $page) => $page->where('listingUnavailable', true)->where('selectedListingId', null));
    }

    public function test_stock_is_shared_by_every_trader_of_the_product(): void
    {
        $this->setUpPayments();
        [, , $listing, $product] = $this->world('commission', '10.00');
        $product->forceFill(['stock_quantity' => 3])->save();
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        $this->checkout($buyer, $listing, $product, 2);

        // Two units are held; the supplier's own page and the broker's page both see one left.
        $fresh = $product->refresh()->load(['variants', 'activeReservations']);
        $this->assertSame(1, $fresh->totalFreeStock());
        $this->get("/product/{$product->id}")->assertInertia(fn (Assert $page) => $page->where('product.options.0.available', 1));
        $this->get("/product/{$product->id}?brokerListingId={$listing->id}")->assertInertia(fn (Assert $page) => $page->where('product.options.0.available', 1));
    }
}
