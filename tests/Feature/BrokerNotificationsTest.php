<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\SourcingRequest;
use App\Models\SupplierApplication;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Notifications\SupplierApplicationUpdated;
use App\Support\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** A broker sees real notifications, can read them one by one, and is told about the orders they brought. */
class BrokerNotificationsTest extends TestCase
{
    use RefreshDatabase;

    private User $broker;

    protected function setUp(): void
    {
        parent::setUp();

        $this->broker = User::factory()->create(['role' => UserRole::Broker]);
    }

    private function notice(User $user, string $title = 'Hello'): void
    {
        $user->notify(new AppNotice('orders', $title, 'Something happened.', '/broker/dashboard?section=orders'));
    }

    public function test_the_feed_is_the_signed_in_persons_own_and_counts_unread(): void
    {
        $other = User::factory()->create(['role' => UserRole::Broker]);
        $this->notice($this->broker, 'Mine');
        $this->notice($other, 'Theirs');

        $this->actingAs($this->broker)->getJson('/notifications/feed')
            ->assertOk()
            ->assertJsonPath('unread', 1)
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.title', 'Mine')
            ->assertJsonPath('items.0.url', '/broker/dashboard?section=orders')
            ->assertJsonPath('hasMore', false);
    }

    public function test_history_comes_in_pages(): void
    {
        foreach (range(1, 25) as $i) {
            $this->notice($this->broker, "Notice {$i}");
        }

        $this->actingAs($this->broker)->getJson('/notifications/feed')->assertJsonCount(20, 'items')->assertJsonPath('hasMore', true);
        $this->actingAs($this->broker)->getJson('/notifications/feed?page=2')->assertJsonCount(5, 'items')->assertJsonPath('hasMore', false);
    }

    public function test_one_notification_is_marked_read_and_only_by_its_owner(): void
    {
        $this->notice($this->broker);
        $this->notice($this->broker, 'Second');
        $id = $this->broker->notifications()->first()->id;

        $stranger = User::factory()->create(['role' => UserRole::Broker]);
        $this->actingAs($stranger)->postJson("/notifications/{$id}/read")->assertNotFound();
        $this->assertSame(2, $this->broker->unreadNotifications()->count());

        $this->actingAs($this->broker)->postJson("/notifications/{$id}/read")->assertOk()->assertJsonPath('unread', 1);
        $this->actingAs($this->broker)->postJson('/notifications/read')->assertOk()->assertJsonPath('unread', 0);
    }

    public function test_the_notifications_page_shows_the_real_feed_not_a_summary(): void
    {
        $this->actingAs($this->broker)->get('/broker/dashboard?section=notifications')->assertOk();
        $this->getJson('/notifications/feed')->assertOk()->assertJsonStructure(['unread', 'page', 'hasMore', 'items']);
    }

    public function test_the_broker_is_told_when_an_order_from_their_listing_moves_or_is_cancelled(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $product = $seller->products()->create(['name' => 'Chair', 'price' => '50000.00', 'status' => ProductStatus::Approved]);

        $order = Order::query()->create([
            'order_number' => 'SM-BRK00001', 'tx_ref' => 'flw-brk-1', 'buyer_id' => $buyer->id, 'seller_id' => $seller->id,
            'broker_id' => $this->broker->id, 'product_id' => $product->id, 'quantity' => 1, 'unit_price' => '50000.00',
            'gross_amount' => '50000.00', 'platform_fee_amount' => '2500.00', 'broker_earning_amount' => '2000.00',
            'seller_net_amount' => '45500.00', 'currency' => 'UGX', 'status' => OrderStatus::Processing,
            'payment_status' => PaymentStatus::Successful,
        ]);

        $order->update(['status' => OrderStatus::Shipped]);
        $order->update(['status' => OrderStatus::Cancelled]);

        $titles = $this->broker->notifications()->get()->map(fn ($n) => $n->data['title'])->all();
        $this->assertContains('Order SM-BRK00001 is on its way', $titles);
        $this->assertContains('Order SM-BRK00001 was cancelled', $titles);
        $this->assertSame('/broker/dashboard?section=orders', $this->broker->notifications()->latest()->latest('id')->first()->data['url']);

        // The shop and the customer are not given the broker's notices, and nobody else gets them.
        $this->assertSame(0, User::query()->whereKeyNot($this->broker->id)->get()->sum(
            fn (User $u) => $u->notifications->filter(fn ($n) => str_starts_with((string) ($n->data['url'] ?? ''), '/broker/'))->count(),
        ));
    }

    public function test_a_broker_application_notice_opens_the_broker_pages(): void
    {
        $application = SupplierApplication::query()->make(['kind' => SupplierApplication::KIND_BROKER, 'reference' => 'APP-X']);
        $application->status = SupplierApplicationStatus::Approved;

        $data = (new SupplierApplicationUpdated($application, 'Hi', 'There'))->toArray($this->broker);

        $this->assertSame('/broker/dashboard', $data['url']);
    }

    public function test_messages_open_inside_the_broker_centre(): void
    {
        $this->assertSame('/broker/messages/5', Workspace::messageUrl($this->broker, 5));

        $this->actingAs($this->broker)->get('/broker/messages')->assertOk()
            ->assertInertia(fn ($page) => $page->component('messages/index')->where('workspace', 'broker'));
    }

    public function test_settings_keep_the_workspace_the_person_came_from(): void
    {
        $workspace = function (string $url): string {
            $found = null;
            $this->get($url)->assertInertia(function ($page) use (&$found): void {
                $found = $page->toArray()['props']['workspace'];
            });

            return (string) $found;
        };

        $this->actingAs($this->broker);
        $this->get('/broker/dashboard');
        $this->assertSame('broker', $workspace('/settings/profile'));

        $this->get('/products');
        $this->assertSame('customer', $workspace('/settings/profile'));

        // A supplier's remembered workspace is not honoured for a broker.
        $this->withSession(['workspace_area' => 'seller']);
        $this->assertSame('customer', $workspace('/settings/profile'));
    }

    public function test_old_notices_with_shop_addresses_open_inside_each_persons_centre(): void
    {
        $buyer = User::factory()->create(['role' => UserRole::Customer]);
        $request = SourcingRequest::query()->create([
            'buyer_id' => $buyer->id, 'title' => 'Chairs', 'category' => 'furniture', 'subcategory' => null,
            'description' => 'Ten ergonomic chairs', 'quantity' => 10, 'budget_min' => 0, 'budget_max' => 0,
            'status' => 'open', 'expires_at' => now()->addDays(10),
        ]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $staff = User::factory()->create(['role' => UserRole::Support]);

        foreach ([$this->broker, $seller, $buyer, $staff] as $user) {
            $user->notify(new AppNotice('requests', 'A', 'B', "/requests/{$request->id}"));
            $user->notify(new AppNotice('messages', 'C', 'D', '/messages/7'));
            $user->notify(new AppNotice('messages', 'E', 'F', '/support'));
        }

        $urls = fn (User $user): array => collect($this->actingAs($user)->getJson('/notifications/feed')->json('items'))->pluck('url')->sort()->values()->all();

        $this->assertSame(['/broker/messages/7', "/broker/requests/{$request->id}", '/support'], $urls($this->broker));
        $this->assertSame(['/seller/messages/7', "/seller/requests/{$request->id}", '/support'], $urls($seller));
        $this->assertSame(['/admin/support', '/messages/7', "/requests/{$request->id}"], $urls($staff));
        // The person who owns the request, and shops, stays in the shop.
        $this->assertSame(['/messages/7', "/requests/{$request->id}", '/support'], $urls($buyer));
    }
}
