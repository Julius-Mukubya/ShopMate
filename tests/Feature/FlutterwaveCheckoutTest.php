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
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class FlutterwaveCheckoutTest extends TestCase
{
    use RefreshDatabase;

    public function test_brokered_checkout_and_flutterwave_verification_records_split(): void
    {
        config([
            'services.flutterwave.secret_key' => 'FLWSECK_TEST-dummy',
            'services.flutterwave.webhook_secret_hash' => 'test-webhook-hash',
            'services.flutterwave.base_url' => 'https://api.flutterwave.com/v3',
            'services.flutterwave.currency' => 'UGX',
            'marketplace.platform_fee_percent' => 5,
        ]);

        Http::fake(function ($request) {
            if (str_ends_with($request->url(), '/payments')) {
                return Http::response([
                    'status' => 'success',
                    'data' => [
                        'link' => 'https://checkout.flutterwave.com/v3/hosted/pay/test-123',
                    ],
                ], 200);
            }

            if (str_contains($request->url(), '/transactions/999888/verify')) {
                $order = Order::query()->firstOrFail();

                return Http::response([
                    'status' => 'success',
                    'data' => [
                        'id' => 999888,
                        'status' => 'successful',
                        'currency' => 'UGX',
                        'amount' => 220000,
                        'tx_ref' => $order->tx_ref,
                    ],
                ], 200);
            }

            return Http::response([], 404);
        });

        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $buyer = User::factory()->create(['role' => UserRole::Customer]);

        $application = BrokerApplication::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $seller->id,
            'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Both,
            'commission_rate' => '10.00',
            'max_markup_percent' => '20.00',
        ]);

        $product = $seller->products()->create([
            'name' => 'Espresso Maker',
            'price' => '100000.00',
            'status' => ProductStatus::Approved,
        ]);

        $listing = BrokerListing::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $seller->id,
            'product_id' => $product->id,
            'broker_application_id' => $application->id,
            'markup_percent' => '10.00',
            'listing_price' => '110000.00',
            'status' => BrokerListingStatus::Active,
        ]);

        $response = $this->actingAs($buyer)->post(route('orders.checkout'), [
            'product_id' => $product->id,
            'broker_listing_id' => $listing->id,
            'quantity' => 2,
            'shipping_address' => 'Plot 14 Kyanja Road',
            'shipping_city' => 'Kampala',
            'shipping_phone' => '+256 700 000000',
        ]);

        $response->assertRedirect('https://checkout.flutterwave.com/v3/hosted/pay/test-123');

        $order = Order::query()->firstOrFail();
        $this->assertSame($seller->id, $order->seller_id);
        $this->assertSame($broker->id, $order->broker_id);
        // 2 * 110,000 = 220,000 gross
        // Platform fee 5% of 220,000 = 11,000
        // Broker: markup only (10,000 * 2 = 20,000), even on a legacy "both" partnership
        // Seller net: 220,000 - 11,000 - 20,000 = 189,000
        $this->assertSame('220000.00', $order->gross_amount);
        $this->assertSame('11000.00', $order->platform_fee_amount);
        $this->assertSame('20000.00', $order->broker_earning_amount);
        $this->assertSame('189000.00', $order->seller_net_amount);
        $this->assertSame(PaymentStatus::Pending, $order->payment_status);

        $this->actingAs($buyer)->get(route('payments.flutterwave.callback', [
            'status' => 'successful',
            'tx_ref' => $order->tx_ref,
            'transaction_id' => '999888',
        ]))->assertRedirect(route('dashboard'));

        $order->refresh();
        $this->assertSame(PaymentStatus::Successful, $order->payment_status);
        $this->assertSame(OrderStatus::Processing, $order->status);
        $this->assertSame('999888', $order->flw_transaction_id);
        $this->assertNotNull($order->paid_at);

        // Webhook with invalid signature is rejected
        $this->postJson(route('webhooks.flutterwave'), [
            'data' => ['id' => 999888, 'tx_ref' => $order->tx_ref],
        ], ['verif-hash' => 'wrong'])->assertUnauthorized();

        // Valid webhook is idempotent
        $this->postJson(route('webhooks.flutterwave'), [
            'data' => ['id' => 999888, 'tx_ref' => $order->tx_ref],
        ], ['verif-hash' => 'test-webhook-hash'])->assertOk();
    }
}
