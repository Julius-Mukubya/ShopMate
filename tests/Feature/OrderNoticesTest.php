<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\User;
use App\Services\DisputeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** Each meaningful order event tells each person once, and says where to look. */
class OrderNoticesTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    /** @return list<string> */
    private function titles(User $user): array
    {
        return $user->notifications()->get()->pluck('data.title')->sort()->values()->all();
    }

    private function settle(Order $order): void
    {
        // The provider confirmation sets the payment and the status in one save, as the payment controller does.
        $order->payment_status = PaymentStatus::Successful;
        $order->status = OrderStatus::Processing;
        $order->paid_at = now();
        $order->save();
    }

    public function test_an_online_payment_tells_the_customer_once_and_the_shop_once(): void
    {
        $seller = $this->person(UserRole::Seller);
        $buyer = $this->person();
        $order = $this->orderFor($buyer, $this->productFor($seller), OrderStatus::PendingPayment, PaymentStatus::Pending);

        $this->settle($order);

        $this->assertSame(["Order {$order->order_number} confirmed"], $this->titles($buyer), 'Confirmed and being prepared are one event.');
        $this->assertSame(["New paid order {$order->order_number}"], $this->titles($seller));
    }

    public function test_saving_an_order_again_without_a_change_sends_nothing(): void
    {
        $buyer = $this->person();
        $order = $this->orderFor($buyer, $this->productFor(), OrderStatus::PendingPayment, PaymentStatus::Pending);
        $this->settle($order);

        $order->refresh()->touch();
        $order->update(['paid_at' => now()]);

        $this->assertCount(1, $buyer->notifications);
    }

    public function test_each_later_step_tells_the_customer_exactly_once(): void
    {
        $buyer = $this->person();
        $order = $this->orderFor($buyer, $this->productFor(), OrderStatus::PendingPayment, PaymentStatus::Pending);
        $this->settle($order);

        $order->update(['status' => OrderStatus::Shipped]);
        $order->update(['status' => OrderStatus::Delivered]);

        $this->assertSame([
            "Order {$order->order_number} confirmed",
            "Order {$order->order_number} is on its way",
            "Order {$order->order_number} was delivered",
        ], collect($this->titles($buyer))->sortBy(fn ($t) => match (true) {
            str_contains($t, 'confirmed') => 0, str_contains($t, 'way') => 1, default => 2
        })->values()->all());
    }

    public function test_a_cash_order_is_announced_when_placed_and_when_it_moves_but_never_as_paid(): void
    {
        $seller = $this->person(UserRole::Seller);
        $buyer = $this->person();
        $order = $this->orderFor($buyer, $this->productFor($seller), OrderStatus::Processing, PaymentStatus::Pending, Order::PAY_ON_DELIVERY);

        $order->update(['status' => OrderStatus::Shipped]);

        $this->assertSame(["Order {$order->order_number} is on its way"], $this->titles($buyer));
        $this->assertSame([], $this->titles($seller), 'Placing is announced by checkout, and a status change does not tell the shop about its own action.');
    }

    public function test_a_buyer_who_opens_a_dispute_tells_the_shop_once_and_resolving_does_not_say_delivered_again(): void
    {
        $seller = $this->person(UserRole::Seller);
        $buyer = $this->person();
        $staff = $this->person(UserRole::Support);
        $order = $this->orderFor($buyer, $this->productFor($seller));
        $service = app(DisputeService::class);

        $dispute = $service->open($order, $buyer, 'damaged', 'It arrived broken.');

        $this->assertSame(["Dispute opened on order {$order->order_number}"], $this->titles($seller));
        $this->assertSame([], $this->titles($buyer), 'The person who opened it is not told about their own action.');

        $service->resolve($dispute, $staff, 'no_action', 'Photos show normal wear.');

        $this->assertSame(OrderStatus::Delivered, $order->fresh()->status);
        $this->assertSame(["Dispute on {$order->order_number} resolved"], $this->titles($buyer));
        $this->assertCount(2, $seller->notifications, 'Opened, then resolved. Nothing else.');
    }

    public function test_a_return_request_and_its_decision_each_notify_once(): void
    {
        $seller = $this->person(UserRole::Seller);
        $buyer = $this->person();
        $order = $this->orderFor($buyer, $this->productFor($seller));
        $service = app(DisputeService::class);

        $return = $service->requestReturn($order, $buyer, 1, 'Wrong size');
        $this->assertSame(["Return asked for order {$order->order_number}"], $this->titles($seller));

        $service->decideReturn($return, $seller, true, 'Send it back');
        $this->assertSame(["Your return for {$order->order_number} was accepted"], $this->titles($buyer));
    }

    public function test_the_notice_links_for_orders_open_pages_the_recipient_can_reach(): void
    {
        $seller = $this->person(UserRole::Seller);
        $buyer = $this->person();
        $order = $this->orderFor($buyer, $this->productFor($seller), OrderStatus::PendingPayment, PaymentStatus::Pending);
        $this->settle($order);

        foreach ([$buyer, $seller] as $person) {
            $url = $person->notifications()->firstOrFail()->data['url'];
            $this->assertStringStartsWith('/', $url);
            $this->actingAs($person)->get($url)->assertOk();
        }
    }
}
