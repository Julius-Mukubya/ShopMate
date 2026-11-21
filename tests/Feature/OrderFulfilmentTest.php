<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OrderFulfilmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_sees_orders_and_seller_can_update_fulfilment_status(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $otherSeller = User::factory()->create(['role' => UserRole::Seller]);
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        $product = $seller->products()->create([
            'name' => 'Ceramic Diffuser',
            'price' => '80000.00',
            'status' => ProductStatus::Approved,
        ]);

        $order = Order::query()->create([
            'order_number' => 'SM-TEST0001',
            'tx_ref' => 'flw-test-ref-1',
            'buyer_id' => $buyer->id,
            'seller_id' => $seller->id,
            'product_id' => $product->id,
            'quantity' => 1,
            'unit_price' => '80000.00',
            'gross_amount' => '80000.00',
            'platform_fee_amount' => '4000.00',
            'broker_earning_amount' => '0.00',
            'seller_net_amount' => '76000.00',
            'currency' => 'UGX',
            'status' => OrderStatus::Processing,
            'payment_status' => PaymentStatus::Successful,
        ]);

        $this->actingAs($buyer)
            ->get(route('orders.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('orders/index')
                ->has('orders', 1)
                ->where('orders.0.orderNumber', 'SM-TEST0001'));

        $this->actingAs($otherSeller)
            ->patch(route('seller.orders.update', $order), [
                'status' => OrderStatus::Shipped->value,
            ])
            ->assertForbidden();

        $this->actingAs($seller)
            ->patch(route('seller.orders.update', $order), [
                'status' => OrderStatus::Shipped->value,
            ])
            ->assertSessionHasNoErrors();

        $order->refresh();
        $this->assertSame(OrderStatus::Shipped, $order->status);
    }
}
