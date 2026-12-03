<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\SupportCase;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminUserAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_superadmin_turns_on_selling_and_it_is_logged(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $person = User::factory()->create(['role' => UserRole::Customer]);

        $this->actingAs($admin)
            ->post(route('admin.users.selling', $person), [
                'enabled' => true,
                'shop_name' => 'Ntinda Crafts',
                'location' => 'Ntinda, Kampala',
            ])
            ->assertSessionHasNoErrors();

        $person->refresh();
        $this->assertTrue($person->canSell());
        $this->assertSame('Ntinda Crafts', $person->sellerProfile?->business_name);
        $this->assertDatabaseHas('admin_actions', [
            'actor_id' => $admin->id,
            'target_user_id' => $person->id,
            'action' => 'selling_on',
        ]);

        // The new seller can open their workspace.
        $this->actingAs($person)->get(route('seller.dashboard'))->assertOk();
    }

    public function test_a_new_shop_needs_a_name(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $person = User::factory()->create();

        $this->actingAs($admin)
            ->post(route('admin.users.selling', $person), ['enabled' => true])
            ->assertSessionHasErrors('shop_name');

        $this->assertFalse($person->fresh()->canSell());
        $this->assertSame(0, AdminAction::query()->count());
    }

    public function test_turning_off_selling_hides_the_shops_products(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $product = $seller->products()->create([
            'name' => 'Banana fibre basket',
            'price' => '30000',
            'status' => ProductStatus::Approved,
        ]);

        $this->get(route('catalog.product.show', $product->id))->assertOk();

        $this->actingAs($admin)
            ->post(route('admin.users.selling', $seller), ['enabled' => false])
            ->assertSessionHasNoErrors();

        $seller->refresh();
        $this->assertFalse($seller->canSell());
        $this->assertSame(UserRole::Customer, $seller->role);
        $this->assertFalse($product->fresh()->isPublished());
        $this->get(route('catalog.product.show', $product->id))->assertNotFound();
        $this->actingAs($seller)->get(route('seller.dashboard'))->assertRedirect(route('sell'));
    }

    public function test_only_the_superadmin_can_change_access(): void
    {
        $person = User::factory()->create();

        foreach ([UserRole::Operations, UserRole::Support, UserRole::Finance, UserRole::Seller, UserRole::Customer] as $role) {
            $actor = User::factory()->create(['role' => $role]);

            $this->actingAs($actor)
                ->post(route('admin.users.selling', $person), ['enabled' => true, 'shop_name' => 'Sneaky'])
                ->assertForbidden();
            $this->actingAs($actor)
                ->post(route('admin.users.suspend', $person), ['suspended' => true, 'reason' => 'x'])
                ->assertForbidden();
        }

        $this->assertFalse($person->fresh()->canSell());
        $this->assertFalse($person->fresh()->isSuspended());
    }

    public function test_superadmin_cannot_change_themselves_or_other_superadmins(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $other = User::factory()->create(['role' => UserRole::Superadmin]);

        foreach ([$admin, $other] as $target) {
            $this->actingAs($admin)
                ->post(route('admin.users.suspend', $target), ['suspended' => true, 'reason' => 'Testing'])
                ->assertSessionHasErrors('user');
            $this->actingAs($admin)
                ->post(route('admin.users.role', $target), ['role' => 'customer'])
                ->assertSessionHasErrors('user');
        }

        $this->assertFalse($other->fresh()->isSuspended());
    }

    public function test_staff_cannot_be_given_selling_and_sellers_cannot_become_staff(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $support = User::factory()->create(['role' => UserRole::Support]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);

        $this->actingAs($admin)
            ->post(route('admin.users.selling', $support), ['enabled' => true, 'shop_name' => 'Staff shop'])
            ->assertSessionHasErrors('user');
        $this->actingAs($admin)
            ->post(route('admin.users.role', $seller), ['role' => 'finance'])
            ->assertSessionHasErrors('role');
        $this->actingAs($admin)
            ->post(route('admin.users.role', $seller), ['role' => 'superadmin'])
            ->assertSessionHasErrors('role');

        $this->assertSame(UserRole::Seller, $seller->fresh()->role);
    }

    public function test_role_change_keeps_what_a_seller_could_do(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);

        $this->actingAs($admin)
            ->post(route('admin.users.role', $seller), ['role' => 'customer'])
            ->assertSessionHasNoErrors();

        $seller->refresh();
        $this->assertSame(UserRole::Customer, $seller->role);
        $this->assertTrue($seller->canSell());
        $this->assertDatabaseHas('admin_actions', ['action' => 'role_changed', 'target_user_id' => $seller->id]);
    }

    public function test_suspended_people_are_signed_out_and_their_products_hidden(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $product = $seller->products()->create([
            'name' => 'Clay pot',
            'price' => '12000',
            'status' => ProductStatus::Approved,
        ]);

        $this->actingAs($admin)
            ->post(route('admin.users.suspend', $seller), ['suspended' => true])
            ->assertSessionHasErrors('reason');

        $this->actingAs($admin)
            ->post(route('admin.users.suspend', $seller), ['suspended' => true, 'reason' => 'Selling fake goods'])
            ->assertSessionHasNoErrors();

        $this->assertTrue($seller->fresh()->isSuspended());
        $this->assertFalse($product->fresh()->isPublished());

        $this->actingAs($seller->fresh())
            ->get(route('seller.dashboard'))
            ->assertRedirect(route('login'));
        $this->assertGuest();

        $this->actingAs($admin)
            ->post(route('admin.users.suspend', $seller), ['suspended' => false])
            ->assertSessionHasNoErrors();
        $this->assertFalse($seller->fresh()->isSuspended());
        $this->assertTrue($product->fresh()->isPublished());
        $this->assertSame(
            ['suspended', 'unsuspended'],
            AdminAction::query()->orderBy('id')->pluck('action')->all(),
        );
    }

    public function test_suspended_shops_leave_the_shops_page(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $seller->sellerProfile()->create(['business_name' => 'Ntinda Crafts']);

        // Listed on the shops page (featured, newest or the list) and open.
        $this->get(route('suppliers.index'))->assertSee('Ntinda Crafts');
        $this->get(route('suppliers.show', $seller->id))->assertOk();

        $this->actingAs($admin)
            ->post(route('admin.users.suspend', $seller), ['suspended' => true, 'reason' => 'Testing'])
            ->assertSessionHasNoErrors();

        auth()->logout();
        $this->get(route('suppliers.index'))->assertOk()->assertDontSee('Ntinda Crafts');
        $this->get(route('suppliers.show', $seller->id))->assertNotFound();
    }

    public function test_people_list_searches_filters_and_pages(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin, 'name' => 'Admin Person']);
        User::factory()->count(25)->create(['role' => UserRole::Customer]);
        User::factory()->create(['role' => UserRole::Seller, 'name' => 'Okello Traders']);
        User::factory()->create(['role' => UserRole::Customer, 'suspended_at' => now()]);

        $this->actingAs($admin)
            ->get(route('admin.dashboard', ['section' => 'users', 'people_q' => 'okello']))
            ->assertInertia(fn (Assert $page) => $page
                ->where('initialSection', 'Users')
                ->has('people.data', 1)
                ->where('people.data.0.name', 'Okello Traders')
                ->where('people.data.0.canSell', true)
                ->where('people.data.0.manageable', true));

        $this->actingAs($admin)
            ->get(route('admin.dashboard', ['people' => 'suspended']))
            ->assertInertia(fn (Assert $page) => $page
                ->has('people.data', 1)
                ->where('people.counts.suspended', 1)
                ->where('people.counts.all', 28));

        $this->actingAs($admin)
            ->get(route('admin.dashboard', ['page' => 2]))
            ->assertInertia(fn (Assert $page) => $page
                ->where('people.page', 2)
                ->where('people.lastPage', 2)
                ->has('people.data', 8));
    }

    public function test_seller_requests_carry_the_requested_shop_for_one_click_approval(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $person = User::factory()->create();
        SupportCase::query()->create([
            'user_id' => $person->id,
            'subject' => 'Seller access request',
            'priority' => 'normal',
            'status' => 'open',
            'message' => "Shop name: Mama Rose Fabrics\nProducts: Kitenge\nLocation: Owino, Kampala",
        ]);

        $this->actingAs($admin)
            ->get(route('admin.dashboard', ['section' => 'support']))
            ->assertInertia(fn (Assert $page) => $page
                ->where('dbSupportCases.0.userId', $person->id)
                ->where('dbSupportCases.0.userCanSell', false)
                ->where('dbSupportCases.0.requestedShop', 'Mama Rose Fabrics')
                ->where('dbSupportCases.0.requestedLocation', 'Owino, Kampala'));
    }

    public function test_activity_lists_access_changes_for_the_superadmin_only(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin, 'name' => 'Grace Admin']);
        $person = User::factory()->create(['name' => 'Peter Broker']);

        $this->actingAs($admin)->post(route('admin.users.broker', $person), ['enabled' => true]);

        $this->actingAs($admin)
            ->get(route('admin.dashboard', ['section' => 'activity']))
            ->assertInertia(fn (Assert $page) => $page
                ->where('initialSection', 'Activity')
                ->where('activity.0.action', 'Turned on broker access')
                ->where('activity.0.actor', 'Grace Admin')
                ->where('activity.0.target', 'Peter Broker'));

        $operations = User::factory()->create(['role' => UserRole::Operations]);
        $this->actingAs($operations)
            ->get(route('admin.operations.dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('activity', []));
    }
}
