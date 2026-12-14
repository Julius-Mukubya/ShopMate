<?php

namespace Tests\Concerns;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\Product;
use App\Models\PushSubscription;
use App\Models\User;
use App\Push\PushGateway;
use App\Push\PushResult;

/** Small builders for the communication tests: people in each role, a product, an order, and a fake push service. */
trait MakesCommunicationRecords
{
    private int $orderCounter = 0;

    protected function person(UserRole $role = UserRole::Customer, array $attributes = []): User
    {
        return User::factory()->create(['role' => $role] + $attributes);
    }

    protected function productFor(?User $seller = null, string $name = 'Kitenge dress'): Product
    {
        $seller ??= $this->person(UserRole::Seller);

        return $seller->products()->create(['name' => $name, 'price' => '50000.00', 'status' => ProductStatus::Approved]);
    }

    protected function orderFor(User $buyer, Product $product, OrderStatus $status = OrderStatus::Delivered, PaymentStatus $payment = PaymentStatus::Successful, ?string $method = null): Order
    {
        $this->orderCounter++;
        $attributes = [
            'order_number' => 'SM-COM'.$this->orderCounter.'-'.$buyer->id,
            'tx_ref' => 'flw-com-'.$this->orderCounter.'-'.$buyer->id,
            'buyer_id' => $buyer->id,
            'seller_id' => $product->seller_id,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'quantity' => 1,
            'unit_price' => '50000.00',
            'gross_amount' => '50000.00',
            'platform_fee_amount' => '2500.00',
            'broker_earning_amount' => '0.00',
            'seller_net_amount' => '47500.00',
            'currency' => 'UGX',
            'status' => $status,
            'payment_status' => $payment,
        ];

        if ($method !== null) {
            $attributes['payment_method'] = $method;
        }

        return Order::query()->create($attributes);
    }

    /** Switches background push on with a gateway that records what it was asked to send. */
    protected function fakePush(string $outcome = 'delivered'): object
    {
        config(['push.public_key' => 'BPublicKeyForTests', 'push.private_key' => 'privateKeyForTests', 'push.subject' => 'mailto:test@example.com']);

        $gateway = new class($outcome) implements PushGateway
        {
            /** @var list<array{id: int, payload: array<string, mixed>}> */
            public array $sent = [];

            public function __construct(public string $outcome) {}

            public function available(): bool
            {
                return true;
            }

            public function send(PushSubscription $subscription, array $payload): PushResult
            {
                $this->sent[] = ['id' => $subscription->id, 'payload' => $payload];

                return match ($this->outcome) {
                    'gone' => PushResult::gone(410, 'Gone'),
                    'failed' => PushResult::failed(500, 'Server error'),
                    'throw' => throw new \RuntimeException('The push service is down.'),
                    default => PushResult::delivered(201),
                };
            }
        };

        $this->app->instance(PushGateway::class, $gateway);

        return $gateway;
    }

    protected function subscribe(User $user, string $name = 'one'): PushSubscription
    {
        $endpoint = "https://fcm.googleapis.com/fcm/send/{$name}-{$user->id}";

        return PushSubscription::query()->create([
            'user_id' => $user->id,
            'endpoint_hash' => PushSubscription::hash($endpoint),
            'endpoint' => $endpoint,
            'public_key' => 'BKey'.$name,
            'auth_token' => 'auth'.$name,
        ]);
    }
}
