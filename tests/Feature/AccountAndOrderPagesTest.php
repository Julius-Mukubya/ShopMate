<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\ContentReport;
use App\Models\Conversation;
use App\Models\Delivery;
use App\Models\NotificationPreference;
use App\Models\Order;
use App\Models\ReturnRequest;
use App\Models\User;
use App\Models\UserAddress;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * What customers, suppliers and brokers do with their own records: their
 * addresses and notices, their orders, returns, disputes and messages.
 */
class AccountAndOrderPagesTest extends TestCase
{
    use RefreshDatabase;

    private function order(OrderStatus $status = OrderStatus::Delivered): Order
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $product = $seller->products()->create(['name' => 'Gomesi', 'price' => '80000.00', 'status' => ProductStatus::Approved]);

        return Order::query()->create([
            'order_number' => 'SM-ACC1',
            'tx_ref' => 'flw-acc-1',
            'buyer_id' => User::factory()->create()->id,
            'seller_id' => $seller->id,
            'product_id' => $product->id,
            'product_name' => 'Gomesi',
            'quantity' => 2,
            'unit_price' => '80000.00',
            'gross_amount' => '160000.00',
            'platform_fee_amount' => '8000.00',
            'broker_earning_amount' => '0.00',
            'seller_net_amount' => '152000.00',
            'currency' => 'UGX',
            'status' => $status,
            'payment_status' => PaymentStatus::Successful,
        ]);
    }

    public function test_people_keep_their_own_addresses_and_notification_choices(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();

        $this->actingAs($user)->post('/settings/addresses', ['phone' => '0772123456', 'address' => 'Plot 4, Kira Road', 'city' => 'Kampala'])->assertSessionHasNoErrors();
        $address = UserAddress::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertTrue($address->is_default);

        $this->actingAs($other)->delete("/settings/addresses/{$address->id}")->assertNotFound();
        $this->actingAs($user)->get('/settings/addresses')->assertInertia(fn (Assert $page) => $page->component('settings/addresses')->has('addresses', 1));

        $this->actingAs($user)->patch('/settings/notifications', ['topics' => ['messages' => false]])->assertSessionHasNoErrors();
        $this->assertFalse(NotificationPreference::query()->where('user_id', $user->id)->where('topic', 'messages')->value('in_app'));
    }

    public function test_a_delivered_order_offers_the_buyer_a_way_to_rate_it(): void
    {
        $order = $this->order();

        $this->actingAs($order->buyer)->get("/orders/{$order->id}")->assertInertia(fn (Assert $page) => $page
            ->where('rate.productUrl', "/product/{$order->product_id}#product-reviews")
            ->where('rate.productRated', false));

        // Nothing is offered before delivery, and the supplier is never asked to rate their own sale.
        $this->actingAs($order->seller)->get("/orders/{$order->id}")->assertInertia(fn (Assert $page) => $page->where('rate', null));
        $order->forceFill(['status' => OrderStatus::Shipped])->save();
        $this->actingAs($order->buyer)->get("/orders/{$order->id}")->assertInertia(fn (Assert $page) => $page->where('rate', null));
    }

    public function test_an_order_is_shown_only_to_the_people_in_it(): void
    {
        $order = $this->order();

        $this->actingAs($order->buyer)->get("/orders/{$order->id}")->assertInertia(fn (Assert $page) => $page
            ->component('orders/show')
            ->where('role', 'buyer')
            ->where('can.return', true)
            ->where('order.earning', null));
        $this->actingAs($order->seller)->get("/orders/{$order->id}")->assertInertia(fn (Assert $page) => $page
            ->where('role', 'seller')
            ->where('order.earning', 152000));
        $this->actingAs(User::factory()->create())->get("/orders/{$order->id}")->assertForbidden();
        $this->actingAs(User::factory()->create())->getJson("/api/v1/orders/{$order->id}")->assertForbidden();
        $this->actingAs($order->buyer)->getJson('/api/v1/orders')->assertJsonPath('data.0.number', 'SM-ACC1');
    }

    public function test_a_customer_asks_for_a_return_and_the_supplier_answers(): void
    {
        $order = $this->order();

        $this->actingAs($order->seller)->post("/orders/{$order->id}/returns", ['quantity' => 1, 'reason' => 'Wrong size sent'])->assertForbidden();
        $this->actingAs($order->buyer)->post("/orders/{$order->id}/returns", ['quantity' => 1, 'reason' => 'Wrong size sent'])->assertSessionHasNoErrors();
        $return = ReturnRequest::query()->where('order_id', $order->id)->firstOrFail();

        $this->actingAs($order->buyer)->post("/seller/returns/{$return->id}/decide", ['approve' => true, 'note' => 'Send it back'])->assertForbidden();
        $this->actingAs($order->seller)->post("/seller/returns/{$return->id}/decide", ['approve' => true, 'note' => 'Send it back to our shop.'])->assertSessionHasNoErrors();

        $this->assertSame('approved', $return->fresh()->status);
    }

    public function test_dispatch_and_delivery_are_recorded_on_the_delivery(): void
    {
        $order = $this->order(OrderStatus::Processing);

        $this->actingAs($order->seller)->patch("/seller/orders/{$order->id}", ['status' => 'shipped', 'carrier' => 'SafeBoda'])->assertSessionHasNoErrors();
        $this->assertSame('dispatched', Delivery::query()->where('order_id', $order->id)->value('status'));
        $this->assertSame(OrderStatus::Shipped, $order->fresh()->status);

        $this->actingAs($order->seller)->patch("/seller/orders/{$order->id}", ['status' => 'delivered'])->assertSessionHasNoErrors();
        $this->assertSame(OrderStatus::Delivered, $order->fresh()->status);
    }

    public function test_messages_stay_between_the_people_in_the_conversation(): void
    {
        $order = $this->order();
        $stranger = User::factory()->create();

        $this->actingAs($order->buyer)->post('/conversations', ['recipient_id' => $order->seller_id, 'body' => 'Is the red one available?'])->assertRedirect();
        $conversation = Conversation::query()->firstOrFail();

        $this->actingAs($order->seller)->post("/messages/{$conversation->id}", ['body' => 'Yes, it is.'])->assertRedirect();
        $this->actingAs($stranger)->get("/messages/{$conversation->id}")->assertForbidden();
        $this->actingAs($stranger)->post("/messages/{$conversation->id}", ['body' => 'Hello'])->assertForbidden();
        $this->actingAs($order->buyer)->get("/messages/{$conversation->id}")->assertInertia(fn (Assert $page) => $page
            ->component('messages/index')
            ->has('open.messages', 2));

        // Customers can't start conversations with other customers they have no order with.
        $this->actingAs($stranger)->post('/conversations', ['recipient_id' => $order->buyer_id, 'body' => 'Hi'])->assertForbidden();
    }

    public function test_signed_in_people_can_report_content_to_staff(): void
    {
        $order = $this->order();

        $this->actingAs($order->buyer)->post('/reports', ['subject_type' => 'product', 'subject_id' => $order->product_id, 'reason' => 'counterfeit'])->assertSessionHasNoErrors();
        $this->post('/reports', ['subject_type' => 'product', 'subject_id' => $order->product_id, 'reason' => 'counterfeit']);

        $this->assertSame(1, ContentReport::query()->count());
    }
}
