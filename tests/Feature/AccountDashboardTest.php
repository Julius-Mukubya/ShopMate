<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\SupportCase;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** The shopper's dashboard: where their orders stand, for customers only. */
class AccountDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_customer_sees_the_counts_of_their_orders_and_open_tickets(): void
    {
        $customer = User::factory()->create(['role' => UserRole::Customer]);
        SupportCase::query()->create(['user_id' => $customer->id, 'subject' => 'Help', 'category' => 'orders', 'message' => 'Where is it?', 'priority' => 'normal', 'status' => 'open']);
        SupportCase::query()->create(['user_id' => $customer->id, 'subject' => 'Done', 'category' => 'orders', 'message' => 'Fixed', 'priority' => 'normal', 'status' => 'resolved']);

        $this->actingAs($customer)->get(route('account.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('account/dashboard')
            ->where('stats.total', 0)
            ->where('stats.needsPayment', 0)
            ->where('stats.inProgress', 0)
            ->where('stats.delivered', 0)
            ->where('stats.openTickets', 1)
            ->where('workspace', 'customer')
            ->where('ordersCount', 0));
    }

    public function test_suppliers_brokers_and_staff_are_sent_to_their_own_workspace(): void
    {
        foreach ([UserRole::Seller, UserRole::Broker, UserRole::Support] as $role) {
            $user = User::factory()->create(['role' => $role, 'can_sell' => $role === UserRole::Seller, 'can_broker' => $role === UserRole::Broker]);

            $this->actingAs($user)->get(route('account.index'))->assertRedirect(route('dashboard'));
        }
    }

    public function test_a_visitor_must_sign_in(): void
    {
        $this->get(route('account.index'))->assertRedirect(route('login'));
    }

    public function test_the_customer_pages_share_the_same_frame_data(): void
    {
        $customer = User::factory()->create(['role' => UserRole::Customer]);

        foreach (['orders.index', 'wishlist.index', 'support.index', 'messages.index', 'announcements.index'] as $name) {
            $this->actingAs($customer)->get(route($name))->assertOk()->assertInertia(fn (Assert $page) => $page
                ->where('workspace', 'customer')
                ->has('ordersCount')
                ->has('wishlistCount'));
        }
    }
}
