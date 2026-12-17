<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\User;
use App\Support\AdminCentre\Pulse;
use App\Support\AdminCentre\Registry;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** The change marker open admin screens watch, and the Overview's recent activity. */
class AdminLiveTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    public function test_the_marker_moves_when_records_change_and_not_for_shoppers_carts(): void
    {
        $buyer = $this->person();
        $product = $this->productFor();
        $before = Pulse::version();

        $order = $this->orderFor($buyer, $product, OrderStatus::Processing, PaymentStatus::Pending);
        $placed = Pulse::version();
        $this->assertNotSame($before, $placed);

        $order->update(['status' => OrderStatus::Shipped]);
        $shipped = Pulse::version();
        $this->assertNotSame($placed, $shipped);

        CartItem::query()->create(['user_id' => $buyer->id, 'product_id' => $product->id, 'quantity' => 1]);
        $this->assertSame($shipped, Pulse::version());
    }

    public function test_counts_are_sent_only_when_something_changed_and_only_to_the_superadmin(): void
    {
        $boss = $this->person(UserRole::Superadmin);
        $first = $this->actingAs($boss)->getJson('/admin/live/pulse')->assertOk()->json();

        $this->assertArrayHasKey('counts', $first);
        $this->assertArrayNotHasKey('counts', $this->actingAs($boss)->getJson('/admin/live/pulse?since='.$first['version'])->json());
        $this->assertArrayNotHasKey('counts', $this->actingAs($this->person(UserRole::Support))->getJson('/admin/live/pulse')->assertOk()->json());
    }

    public function test_only_staff_can_read_the_live_answers(): void
    {
        foreach (['/admin/live/pulse', '/admin/live/overview'] as $url) {
            $this->app['auth']->forgetGuards();
            $this->getJson($url)->assertUnauthorized();

            foreach ([UserRole::Customer, UserRole::Seller, UserRole::Broker] as $role) {
                $this->actingAs($this->person($role))->getJson($url)->assertForbidden();
            }
        }
    }

    public function test_the_overview_shows_recent_records_to_the_superadmin(): void
    {
        $buyer = $this->person(UserRole::Customer, ['name' => 'Recent Buyer']);
        $order = $this->orderFor($buyer, $this->productFor(null, 'Fresh Kitenge'));

        $feed = $this->actingAs($this->person(UserRole::Superadmin))->getJson('/admin/live/overview')->assertOk()->json();
        $panels = collect($feed['panels'])->keyBy('id');

        $this->assertSame($order->order_number, $panels['orders']['rows'][0]['title']);
        $this->assertContains('Recent Buyer', array_column($panels['users']['rows'], 'title'));
        $this->assertNotEmpty($panels['activity']['rows']);
        $this->assertArrayHasKey('staff', $panels->all());
        $this->assertSame(['Orders today', 'Sales today', 'New users today', 'Commission today'], array_column($feed['figures'], 'label'));
        $this->assertSame('Fresh Kitenge', $feed['week']['products'][0]['name']);
        $this->assertCount(7, $feed['week']['sales']);
    }

    public function test_each_staff_role_gets_only_the_panels_of_pages_it_may_open(): void
    {
        $this->orderFor($this->person(), $this->productFor());

        foreach ([UserRole::Operations, UserRole::Support, UserRole::Finance] as $role) {
            $feed = $this->actingAs($this->person($role))->getJson('/admin/live/overview')->assertOk()->json();
            $ids = array_column($feed['panels'], 'id');

            $this->assertNotContains('staff', $ids, "{$role->value} must not see staff actions.");
            // Operations and support may open Users; finance may not.
            $this->assertSame($role !== UserRole::Finance, in_array('users', $ids, true), "{$role->value} and the new accounts panel.");

            foreach ($feed['panels'] as $panel) {
                foreach ($panel['rows'] as $row) {
                    $this->assertTrue(Registry::get($row['section'])->canView(User::query()->where('role', $role)->latest('id')->firstOrFail()), "{$role->value} got a {$row['section']} row.");
                }
            }
        }
    }
}
