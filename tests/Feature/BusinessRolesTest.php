<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\SellerProfile;
use App\Models\SupportCase;
use App\Models\User;
use App\Services\SupplierApplicationService;
use App\Support\BusinessAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * An account is a customer, and may also be a supplier or a broker, never both.
 * Administrators grant either role; a supplier only approves brokers' partnerships.
 */
class BusinessRolesTest extends TestCase
{
    use RefreshDatabase;

    private function openShop(): User
    {
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        SellerProfile::query()->create([
            'user_id' => $supplier->id,
            'business_name' => 'Open Supplier',
            'is_accepting_brokers' => true,
            'max_markup_percent' => 20,
        ]);

        return $supplier;
    }

    private function ask(User $user, string $subject): TestResponse
    {
        return $this->actingAs($user)->post(route('support-cases.store'), [
            'subject' => $subject,
            'message' => 'Contact phone: +256700000000',
            'priority' => 'normal',
        ]);
    }

    public function test_a_customer_can_ask_to_be_a_supplier_or_a_broker_but_not_both(): void
    {
        // Supplier requests are applications now, not support cases.
        $supplier = User::factory()->create();
        app(SupplierApplicationService::class)->start($supplier);
        $this->ask($supplier, BusinessAccess::SUPPLIER_REQUEST)->assertSessionHasErrors('subject');
        $this->ask($supplier, BusinessAccess::BROKER_REQUEST)->assertSessionHasErrors('subject');

        $broker = User::factory()->create();
        $this->ask($broker, BusinessAccess::BROKER_REQUEST)->assertSessionHasNoErrors();
        $this->ask($broker, BusinessAccess::SUPPLIER_REQUEST)->assertSessionHasErrors('subject');
        $this->ask($broker, BusinessAccess::BROKER_REQUEST)->assertSessionHasErrors('subject');

        $this->assertSame(0, SupportCase::query()->where('user_id', $supplier->id)->count());
        $this->assertSame(1, SupportCase::query()->where('user_id', $broker->id)->count());
        // Asking changes nothing about the account itself.
        $this->assertSame(UserRole::Customer, $supplier->fresh()->role);
        $this->assertSame(UserRole::Customer, $broker->fresh()->role);
    }

    public function test_a_supplier_cannot_ask_to_be_a_broker_and_a_broker_cannot_ask_to_be_a_supplier(): void
    {
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        $this->ask($supplier, BusinessAccess::BROKER_REQUEST)->assertSessionHasErrors('subject');
        $this->ask($supplier, BusinessAccess::SUPPLIER_REQUEST)->assertSessionHasErrors('subject');
        $this->ask($broker, BusinessAccess::SUPPLIER_REQUEST)->assertSessionHasErrors('subject');
        $this->ask($broker, BusinessAccess::BROKER_REQUEST)->assertSessionHasErrors('subject');

        $this->assertDatabaseCount('support_cases', 0);
    }

    public function test_only_approved_brokers_can_ask_a_supplier_to_let_them_resell(): void
    {
        $shop = $this->openShop();
        $customer = User::factory()->create();
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        $this->actingAs($customer)->post(route('broker.applications.store'), ['seller_id' => $shop->id])->assertForbidden();
        $this->actingAs($supplier)->post(route('broker.applications.store'), ['seller_id' => $shop->id])->assertForbidden();
        $this->assertDatabaseCount('broker_applications', 0);

        $this->actingAs($broker)->post(route('broker.applications.store'), ['seller_id' => $shop->id])
            ->assertSessionHasNoErrors();
        $this->assertSame(1, BrokerApplication::query()->where('broker_id', $broker->id)->count());
    }

    public function test_a_supplier_cannot_make_anyone_a_broker(): void
    {
        $shop = $this->openShop();
        $customer = User::factory()->create();
        // An application left over from before brokers were approved by administrators.
        $application = BrokerApplication::query()->create([
            'broker_id' => $customer->id,
            'seller_id' => $shop->id,
            'status' => BrokerApplicationStatus::Pending,
        ]);

        $this->actingAs($shop)->post(route('seller.brokers.approve', $application))
            ->assertSessionHasErrors('application');

        $this->assertSame(UserRole::Customer, $customer->fresh()->role);
        $this->assertFalse($customer->fresh()->canBroker());
        $this->assertSame(BrokerApplicationStatus::Pending, $application->fresh()->status);
        // They may still turn it down.
        $this->post(route('seller.brokers.reject', $application))->assertSessionHasNoErrors();
        $this->assertSame(BrokerApplicationStatus::Rejected, $application->fresh()->status);
    }

    public function test_a_supplier_approves_an_approved_broker_without_changing_any_role(): void
    {
        $shop = $this->openShop();
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $this->actingAs($broker)->post(route('broker.applications.store'), ['seller_id' => $shop->id]);

        $this->actingAs($shop)->post(route('seller.brokers.approve', BrokerApplication::query()->firstOrFail()))
            ->assertSessionHasNoErrors();

        $this->assertSame(BrokerApplicationStatus::Approved, BrokerApplication::query()->firstOrFail()->status);
        $this->assertSame(UserRole::Broker, $broker->fresh()->role);
        $this->assertSame(UserRole::Seller, $shop->fresh()->role);
    }

    public function test_suppliers_and_brokers_can_browse_but_do_not_shop_and_have_separate_workspaces(): void
    {
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        foreach ([$supplier, $broker] as $user) {
            $this->actingAs($user);
            foreach (['wishlist.index', 'catalog.index'] as $route) {
                $this->get(route($route))->assertOk();
            }

            // Only customers place orders, so "My orders" is the business's own orders instead.
            $this->assertFalse($user->canPlaceOrders());
        }

        $this->actingAs($supplier)->get(route('orders.index'))->assertRedirect(route('seller.dashboard', ['view' => 'orders']));
        $this->actingAs($broker)->get(route('orders.index'))->assertRedirect(route('broker.dashboard', ['section' => 'orders']));

        $this->actingAs($supplier)->get(route('seller.dashboard'))->assertOk();
        $this->actingAs($supplier)->get(route('broker.dashboard'))->assertForbidden();
        $this->actingAs($broker)->get(route('broker.dashboard'))->assertOk();
        $this->actingAs($broker)->get(route('seller.products.create'))->assertRedirect(route('sell'));
        $this->actingAs($broker)->post(route('seller.products.store'), ['name' => 'Mine'])->assertForbidden();
        $this->assertDatabaseCount('products', 0);
    }

    public function test_sell_on_aire_and_become_a_broker_are_separate_entry_points(): void
    {
        $this->get(route('sell'))->assertRedirect(route('login'));
        $this->get(route('become-broker'))->assertInertia(fn (Assert $page) => $page
            ->component('marketplace/become-broker')
            ->where('signedIn', false));
        $this->get(route('become-broker.start'))->assertRedirect(route('login'));

        $customer = User::factory()->create();
        $this->actingAs($customer)->get(route('become-broker'))->assertInertia(fn (Assert $page) => $page
            ->where('blocked', null)
            ->where('brokerRequest', null));
        $this->get(route('sell'))->assertInertia(fn (Assert $page) => $page->where('blocked', null));

        // Asking for one makes the other unavailable.
        $this->ask($customer, BusinessAccess::BROKER_REQUEST);
        $this->get(route('become-broker'))->assertInertia(fn (Assert $page) => $page
            ->where('brokerRequest.status', 'open'));
        $this->get(route('sell'))->assertInertia(fn (Assert $page) => $page->whereNot('blocked', null));
    }

    public function test_each_role_is_sent_to_its_own_workspace_from_the_entry_points(): void
    {
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        $this->actingAs($supplier)->get(route('sell'))->assertRedirect(route('seller.dashboard'));
        $this->actingAs($supplier)->get(route('become-broker'))->assertRedirect(route('seller.dashboard'));
        $this->actingAs($broker)->get(route('become-broker'))->assertRedirect(route('broker.dashboard'));
        $this->actingAs($broker)->get(route('sell'))->assertRedirect(route('broker.dashboard'));
    }

    public function test_the_supplier_page_offers_customers_the_broker_page_not_the_directory(): void
    {
        $shop = $this->openShop();
        $customer = User::factory()->create();

        $this->actingAs($customer)->get(route('suppliers.show', $shop->id))->assertInertia(fn (Assert $page) => $page
            ->where('canApply', false)
            ->whereNot('applyBlocked', null)
            ->where('canBecomeBroker', true));

        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $this->actingAs($broker)->get(route('suppliers.show', $shop->id))->assertInertia(fn (Assert $page) => $page
            ->where('canApply', true)
            ->where('canBecomeBroker', false));
    }

    public function test_conflicting_accounts_keep_one_role_and_nothing_is_changed(): void
    {
        $sellerAlsoMarked = User::factory()->create(['role' => UserRole::Seller]);
        $sellerAlsoMarked->forceFill(['can_broker' => true])->save();
        $customerWithBoth = User::factory()->create();
        $customerWithBoth->forceFill(['can_sell' => true, 'can_broker' => true])->save();
        $oldSupplier = User::factory()->create();
        $oldSupplier->forceFill(['can_sell' => true])->save();

        $this->assertTrue($sellerAlsoMarked->hasConflictingBusinessRoles());
        $this->assertTrue($sellerAlsoMarked->canSell());
        $this->assertFalse($sellerAlsoMarked->canBroker());
        $this->actingAs($sellerAlsoMarked)->get(route('broker.dashboard'))->assertForbidden();

        $this->assertTrue($customerWithBoth->hasConflictingBusinessRoles());
        $this->assertFalse($customerWithBoth->canSell());
        $this->assertFalse($customerWithBoth->canBroker());
        $this->ask($customerWithBoth, BusinessAccess::SUPPLIER_REQUEST)->assertSessionHasErrors('subject');
        $this->ask($customerWithBoth, BusinessAccess::BROKER_REQUEST)->assertSessionHasErrors('subject');

        // One old mark alone is not a conflict, and keeps working.
        $this->assertTrue($oldSupplier->fresh()->canSell());
        $this->assertFalse($oldSupplier->fresh()->hasConflictingBusinessRoles());
    }

    public function test_the_audit_lists_conflicts_and_old_applications_and_changes_nothing(): void
    {
        $shop = $this->openShop();
        $clean = User::factory()->create(['role' => UserRole::Seller]);
        $conflicted = User::factory()->create(['role' => UserRole::Seller, 'email' => 'both@example.com']);
        $conflicted->forceFill(['can_broker' => true])->save();
        $leftOver = User::factory()->create(['email' => 'leftover@example.com']);
        BrokerApplication::query()->create([
            'broker_id' => $leftOver->id,
            'seller_id' => $shop->id,
            'status' => BrokerApplicationStatus::Pending,
        ]);

        $this->artisan('shopmate:audit-roles')
            ->expectsOutputToContain('both@example.com')
            ->expectsOutputToContain('leftover@example.com')
            ->assertSuccessful();

        $this->assertSame(UserRole::Seller, $conflicted->fresh()->role);
        $this->assertTrue((bool) $conflicted->fresh()->getAttribute('can_broker'));
        $this->assertSame(UserRole::Customer, $leftOver->fresh()->role);
        $this->assertDatabaseCount('broker_applications', 1);
        $this->assertSame([], BusinessAccess::conflicts($clean));
    }

    public function test_the_console_will_not_turn_a_supplier_into_a_broker(): void
    {
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        $customer = User::factory()->create();

        $this->artisan('shopmate:assign-role', ['email' => $supplier->email, 'role' => 'broker'])->assertFailed();
        $this->assertSame(UserRole::Seller, $supplier->fresh()->role);

        $this->artisan('shopmate:assign-role', ['email' => $customer->email, 'role' => 'broker'])->assertSuccessful();
        $this->assertSame(UserRole::Broker, $customer->fresh()->role);
    }
}
