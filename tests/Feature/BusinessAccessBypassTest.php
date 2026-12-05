<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\SellerProfile;
use App\Models\SupplierApplication;
use App\Models\SupportCase;
use App\Models\User;
use App\Support\BusinessAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Regression tests for the ways an account could become a supplier or a
 * broker without the supplier application, or become both at once. Every
 * route that changes a business role must follow BusinessAccess.
 */
class BusinessAccessBypassTest extends TestCase
{
    use RefreshDatabase;

    private function superadmin(): User
    {
        return User::factory()->create(['role' => UserRole::Superadmin]);
    }

    private function application(User $user, SupplierApplicationStatus $status, string $shop = 'Ntinda Crafts'): SupplierApplication
    {
        return SupplierApplication::query()->forceCreate([
            'reference' => 'APP-'.Str::upper(Str::random(6)),
            'user_id' => $user->id,
            'status' => $status,
            'current_step' => 4,
            'shop_name' => $shop,
            'decided_at' => $status === SupplierApplicationStatus::Approved ? now() : null,
        ]);
    }

    // Admin screen: selling

    public function test_admin_cannot_turn_selling_on_for_someone_whose_application_is_not_approved(): void
    {
        $admin = $this->superadmin();

        foreach ([SupplierApplicationStatus::Draft, SupplierApplicationStatus::Submitted, SupplierApplicationStatus::ChangesRequested, SupplierApplicationStatus::Rejected] as $status) {
            $person = User::factory()->create();
            $this->application($person, $status);

            $this->actingAs($admin)
                ->post(route('admin.users.selling', $person), ['enabled' => true, 'shop_name' => 'Shortcut'])
                ->assertSessionHasErrors('selling');

            $this->assertFalse($person->fresh()->canSell(), $status->value);
        }

        $this->assertSame(0, SellerProfile::query()->count());
        $this->assertSame(0, AdminAction::query()->count());
    }

    public function test_admin_can_only_give_selling_back_after_an_approved_application(): void
    {
        $admin = $this->superadmin();
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        $application = $this->application($supplier, SupplierApplicationStatus::Approved);
        SellerProfile::query()->create(['user_id' => $supplier->id, 'business_name' => 'Ntinda Crafts']);

        $this->actingAs($admin)->post(route('admin.users.selling', $supplier), ['enabled' => false])->assertSessionHasNoErrors();
        $this->assertFalse($supplier->fresh()->canSell());

        $this->actingAs($admin)->post(route('admin.users.selling', $supplier), ['enabled' => true])->assertSessionHasNoErrors();

        $supplier->refresh();
        $this->assertTrue($supplier->canSell());
        $this->assertSame(UserRole::Seller, $supplier->role);
        $this->assertSame(1, SellerProfile::query()->where('user_id', $supplier->id)->count());
        $this->assertDatabaseHas('admin_actions', ['action' => 'selling_on', 'target_user_id' => $supplier->id]);
        $this->assertSame($application->reference, AdminAction::query()->where('action', 'selling_on')->value('details')['application']);
    }

    public function test_admin_cannot_make_a_broker_a_supplier_even_with_an_old_approved_application(): void
    {
        $admin = $this->superadmin();
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        $this->application($broker, SupplierApplicationStatus::Approved);

        $this->actingAs($admin)
            ->post(route('admin.users.selling', $broker), ['enabled' => true])
            ->assertSessionHasErrors('selling');

        $broker->refresh();
        $this->assertSame(UserRole::Broker, $broker->role);
        $this->assertFalse($broker->canSell());
        $this->assertFalse($broker->hasConflictingBusinessRoles());
    }

    public function test_an_old_seller_access_support_case_does_not_give_selling(): void
    {
        $admin = $this->superadmin();
        $person = User::factory()->create();
        SupportCase::query()->create([
            'user_id' => $person->id,
            'subject' => BusinessAccess::SUPPLIER_REQUEST,
            'priority' => 'normal',
            'status' => 'open',
            'message' => 'Shop name: Mama Rose Fabrics',
        ]);

        $this->actingAs($admin)
            ->post(route('admin.users.selling', $person), ['enabled' => true, 'shop_name' => 'Mama Rose Fabrics'])
            ->assertSessionHasErrors('selling');

        $this->assertFalse($person->fresh()->canSell());
    }

    // Admin screen: broker

    public function test_admin_cannot_turn_broker_access_on_for_anyone(): void
    {
        $admin = $this->superadmin();
        $customer = User::factory()->create();
        $supplier = User::factory()->create(['role' => UserRole::Seller]);

        foreach ([$customer, $supplier] as $person) {
            $this->actingAs($admin)
                ->post(route('admin.users.broker', $person), ['enabled' => true])
                ->assertSessionHasErrors('broker');
        }

        $this->assertSame(UserRole::Customer, $customer->fresh()->role);
        $this->assertFalse($customer->fresh()->canBroker());
        $this->assertSame(UserRole::Seller, $supplier->fresh()->role);
        $this->assertFalse($supplier->fresh()->hasConflictingBusinessRoles());
        $this->assertSame(0, AdminAction::query()->count());
    }

    public function test_admin_can_still_turn_broker_access_off(): void
    {
        $admin = $this->superadmin();
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        $this->actingAs($admin)->post(route('admin.users.broker', $broker), ['enabled' => false])->assertSessionHasNoErrors();

        $this->assertSame(UserRole::Customer, $broker->fresh()->role);
        $this->assertFalse($broker->fresh()->canBroker());
    }

    // Admin screen: role changes

    public function test_role_endpoint_cannot_give_supplier_broker_or_superadmin(): void
    {
        $admin = $this->superadmin();
        $person = User::factory()->create();

        foreach (['seller', 'broker', 'superadmin'] as $role) {
            $this->actingAs($admin)
                ->post(route('admin.users.role', $person), ['role' => $role])
                ->assertSessionHasErrors('role');
        }

        $this->assertSame(UserRole::Customer, $person->fresh()->role);
    }

    public function test_legacy_marked_or_shop_owning_accounts_cannot_become_staff(): void
    {
        $admin = $this->superadmin();
        $legacySeller = User::factory()->create();
        $legacySeller->forceFill(['can_sell' => true])->save();
        $legacyBroker = User::factory()->create();
        $legacyBroker->forceFill(['can_broker' => true])->save();
        $owner = User::factory()->create();
        $owner->products()->create(['name' => 'Owned item', 'price' => '10000.00', 'status' => ProductStatus::Approved]);

        foreach ([$legacySeller, $legacyBroker, $owner] as $person) {
            $this->actingAs($admin)
                ->post(route('admin.users.role', $person), ['role' => 'operations'])
                ->assertSessionHasErrors('role');
            $this->assertSame(UserRole::Customer, $person->fresh()->role);
        }
    }

    public function test_staff_can_still_be_appointed_and_returned_to_customer(): void
    {
        $admin = $this->superadmin();
        $person = User::factory()->create();

        $this->actingAs($admin)->post(route('admin.users.role', $person), ['role' => 'support'])->assertSessionHasNoErrors();
        $this->assertSame(UserRole::Support, $person->fresh()->role);

        $this->actingAs($admin)->post(route('admin.users.role', $person), ['role' => 'customer'])->assertSessionHasNoErrors();
        $this->assertSame(UserRole::Customer, $person->fresh()->role);
    }

    // Legacy conflicts are reported, never converted

    public function test_conflicting_accounts_are_reported_and_left_as_they_are(): void
    {
        $admin = $this->superadmin();
        $both = User::factory()->create(['name' => 'Both Marks', 'email' => 'both@example.com']);
        $both->forceFill(['can_sell' => true, 'can_broker' => true])->save();

        $this->actingAs($admin)
            ->post(route('admin.users.role', $both), ['role' => 'finance'])
            ->assertSessionHasErrors('role');
        $this->actingAs($admin)
            ->post(route('admin.users.selling', $both), ['enabled' => true])
            ->assertSessionHasErrors('selling');

        $both->refresh();
        $this->assertSame(UserRole::Customer, $both->role);
        $this->assertTrue((bool) $both->getAttribute('can_sell'));
        $this->assertTrue((bool) $both->getAttribute('can_broker'));

        $this->actingAs($admin)
            ->get(route('admin.dashboard', ['section' => 'users', 'people_q' => 'both@example.com']))
            ->assertInertia(fn (Assert $page) => $page
                ->where('people.data.0.name', 'Both Marks')
                ->where('people.data.0.conflicts.0', 'Marked as both a supplier and a broker.')
                ->whereType('people.data.0.sellingBlock', 'string')
                ->whereType('people.data.0.brokerBlock', 'string')
                ->whereType('people.data.0.staffBlock', 'string'));

        $this->artisan('shopmate:audit-roles')->assertSuccessful();
        $this->assertTrue((bool) $both->fresh()->getAttribute('can_broker'));
    }

    // Console command

    public function test_console_cannot_create_a_supplier_without_an_approved_application(): void
    {
        $person = User::factory()->create();

        $this->artisan('shopmate:assign-role', ['email' => $person->email, 'role' => 'seller'])->assertFailed();
        $this->assertSame(UserRole::Customer, $person->fresh()->role);

        $this->application($person, SupplierApplicationStatus::Submitted);
        $this->artisan('shopmate:assign-role', ['email' => $person->email, 'role' => 'seller'])->assertFailed();
        $this->assertFalse($person->fresh()->canSell());
    }

    public function test_console_gives_selling_back_after_an_approved_application(): void
    {
        $person = User::factory()->create();
        $this->application($person, SupplierApplicationStatus::Approved, 'Gulu Agro Inputs');

        $this->artisan('shopmate:assign-role', ['email' => $person->email, 'role' => 'seller'])->assertSuccessful();

        $person->refresh();
        $this->assertTrue($person->canSell());
        $this->assertSame('Gulu Agro Inputs', $person->sellerProfile?->business_name);
        $this->assertDatabaseHas('admin_actions', ['action' => 'selling_on', 'target_user_id' => $person->id, 'actor_id' => null]);
    }

    public function test_console_broker_follows_the_same_rules_and_is_recorded(): void
    {
        $customer = User::factory()->create();
        $applicant = User::factory()->create();
        $this->application($applicant, SupplierApplicationStatus::Submitted);
        $owner = User::factory()->create();
        $owner->products()->create(['name' => 'Owned item', 'price' => '10000.00', 'status' => ProductStatus::Approved]);

        $this->artisan('shopmate:assign-role', ['email' => $applicant->email, 'role' => 'broker'])->assertFailed();
        $this->artisan('shopmate:assign-role', ['email' => $owner->email, 'role' => 'broker'])->assertFailed();
        $this->assertFalse($applicant->fresh()->canBroker());
        $this->assertFalse($owner->fresh()->canBroker());

        $this->artisan('shopmate:assign-role', ['email' => $customer->email, 'role' => 'broker'])->assertSuccessful();
        $this->assertSame(UserRole::Broker, $customer->fresh()->role);
        $this->assertDatabaseHas('admin_actions', ['action' => 'broker_on', 'target_user_id' => $customer->id, 'actor_id' => null]);
    }

    public function test_console_cannot_make_a_supplier_or_broker_staff(): void
    {
        $supplier = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);

        foreach (['operations', 'superadmin', 'customer'] as $role) {
            $this->artisan('shopmate:assign-role', ['email' => $supplier->email, 'role' => $role])->assertFailed();
            $this->artisan('shopmate:assign-role', ['email' => $broker->email, 'role' => $role])->assertFailed();
        }

        $this->assertSame(UserRole::Seller, $supplier->fresh()->role);
        $this->assertSame(UserRole::Broker, $broker->fresh()->role);
    }

    // The proper path still works

    public function test_operations_cannot_use_the_superadmin_access_routes(): void
    {
        $operations = User::factory()->create(['role' => UserRole::Operations]);
        $person = User::factory()->create();
        $this->application($person, SupplierApplicationStatus::Approved);

        foreach (['selling', 'broker'] as $route) {
            $this->actingAs($operations)
                ->post(route("admin.users.{$route}", $person), ['enabled' => true])
                ->assertForbidden();
        }

        $this->assertFalse($person->fresh()->canSell());
        $this->assertFalse($person->fresh()->canBroker());
    }
}
