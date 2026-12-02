<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\SupportCase;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SellerEntryTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_can_learn_about_selling_without_a_forbidden_page(): void
    {
        $this->get(route('sell'))->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('marketplace/sell')
            ->where('signedIn', false)
            ->where('accessRequest', null));

        $this->get(route('sell.start'))->assertRedirect(route('login'));
        $this->assertGuest();
    }

    public function test_login_returns_to_the_selling_flow(): void
    {
        $user = User::factory()->create();
        $this->get(route('sell.start'))->assertRedirect(route('login'));

        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ])->assertRedirect(route('sell.start'));

        $this->get(route('sell.start'))->assertRedirect(route('sell'));
        $this->get(route('sell'))->assertOk();
        $this->assertFalse($user->fresh()->canSell());
    }

    public function test_registration_preserves_seller_intent_without_granting_selling_access(): void
    {
        $this->get(route('sell.start'))->assertRedirect(route('login'));
        $this->get(route('register'))->assertOk();

        $this->post(route('register.store'), [
            'name' => 'New shop owner',
            'email' => 'new-shop@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => 'seller',
            'can_sell' => true,
        ])->assertRedirect(route('sell.start'));

        $user = User::query()->where('email', 'new-shop@example.com')->firstOrFail();
        $this->assertSame(UserRole::Customer, $user->role);
        $this->assertFalse($user->canSell());
        $this->get(route('sell.start'))->assertRedirect(route('sell'));
    }

    public function test_seller_and_accounts_with_selling_capability_enter_the_existing_workspace(): void
    {
        $seller = User::factory()->create();
        $seller->forceFill(['role' => UserRole::Seller])->save();
        $hybrid = User::factory()->create();
        $hybrid->forceFill(['can_sell' => true])->save();

        foreach ([$seller, $hybrid] as $user) {
            $this->actingAs($user)->get(route('sell'))->assertRedirect(route('seller.dashboard'));
            $this->get(route('seller.dashboard'))->assertOk();
        }
    }

    public function test_customer_seller_page_visits_have_a_useful_next_step_but_writes_stay_forbidden(): void
    {
        $customer = User::factory()->create();
        $this->actingAs($customer);

        foreach (['seller.dashboard', 'seller.products.index', 'seller.products.create'] as $route) {
            $this->get(route($route))->assertRedirect(route('sell'));
        }

        $this->get(route('sell'))->assertInertia(fn (Assert $page) => $page
            ->component('marketplace/sell')
            ->where('signedIn', true)
            ->where('accessRequired', true));

        $this->post(route('seller.products.store'), ['name' => 'Unauthorized product'])->assertForbidden();
        $this->patch(route('seller.store-settings.update'), ['shop_name' => 'Unauthorized shop'])->assertForbidden();
        $this->getJson(route('seller.dashboard'))->assertForbidden();
        $this->get(route('broker.dashboard'))->assertForbidden();
        $this->assertFalse($customer->fresh()->canSell());
        $this->assertDatabaseCount('products', 0);
    }

    public function test_shop_details_use_existing_support_cases_and_pending_status_is_scoped_to_the_account(): void
    {
        $customer = User::factory()->create();
        $other = User::factory()->create();
        $otherCase = SupportCase::create([
            'user_id' => $other->id,
            'subject' => 'Seller access request',
            'message' => 'Private shop details',
            'priority' => 'normal',
            'status' => 'investigating',
        ]);
        $this->actingAs($customer)->get(route('sell'))->assertInertia(fn (Assert $page) => $page->where('accessRequest', null));

        $this->from(route('sell'))->post(route('support-cases.store'), [
            'subject' => 'Seller access request',
            'message' => "Shop name: Kampala Crafts\nProducts: Handmade baskets\nLocation: Kampala\nContact phone: +256700000000",
            'priority' => 'normal',
        ])->assertRedirect(route('sell'))->assertSessionHasNoErrors();

        $case = SupportCase::query()->where('user_id', $customer->id)->sole();
        $this->assertSame('open', $case->status);
        $this->assertNotSame($otherCase->id, $case->id);
        $this->get(route('sell'))->assertInertia(fn (Assert $page) => $page
            ->where('accessRequest.id', $case->id)
            ->where('accessRequest.status', 'open')
            ->missing('accessRequest.message')
            ->missing('accessRequest.user_id'));

        $case->update(['status' => 'investigating']);
        $this->get(route('sell'))->assertInertia(fn (Assert $page) => $page->where('accessRequest.status', 'investigating'));
        $case->update(['status' => 'resolved']);
        $this->get(route('sell'))->assertInertia(fn (Assert $page) => $page->where('accessRequest.status', 'resolved'));
        $this->assertFalse($customer->fresh()->canSell());

        $customer->forceFill(['can_sell' => true])->save();
        $this->actingAs($customer->fresh())->get(route('sell'))->assertRedirect(route('seller.dashboard'));
    }

    public function test_only_support_workspaces_receive_request_details_and_resolving_does_not_enable_selling(): void
    {
        $customer = User::factory()->create();
        $case = SupportCase::create([
            'user_id' => $customer->id,
            'subject' => 'Seller access request',
            'message' => 'Shop name: Kampala Crafts',
            'priority' => 'normal',
            'status' => 'open',
        ]);
        foreach ([UserRole::Support, UserRole::Superadmin] as $role) {
            $reviewer = User::factory()->create();
            $reviewer->forceFill(['role' => $role])->save();
            $this->actingAs($reviewer)->get(route($role === UserRole::Support ? 'admin.support.dashboard' : 'admin.dashboard'))
                ->assertInertia(fn (Assert $page) => $page
                    ->where('dbSupportCases.0.message', $case->message)
                    ->where('dbSupportCases.0.customerEmail', $customer->email));
        }

        $this->patch(route('admin.support-cases.update', $case), ['status' => 'resolved'])->assertSessionHasNoErrors();
        $this->assertFalse($customer->fresh()->canSell());

        $operations = User::factory()->create();
        $operations->forceFill(['role' => UserRole::Operations])->save();
        $this->actingAs($operations)->get(route('admin.operations.dashboard'))->assertInertia(fn (Assert $page) => $page
            ->missing('dbSupportCases.0.message')
            ->missing('dbSupportCases.0.customerEmail'));
        $this->actingAs($customer)->get(route('admin.support.dashboard'))->assertForbidden();
    }
}
