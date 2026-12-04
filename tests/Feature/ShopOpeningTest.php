<?php

namespace Tests\Feature;

use App\Actions\OpenShop;
use App\Enums\UserRole;
use App\Models\SellerProfile;
use App\Models\ShopMembership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
use Tests\TestCase;

class ShopOpeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    public function test_guests_can_discover_opening_but_cannot_create_shops_or_enter_the_workspace(): void
    {
        $this->get(route('sell'))->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('marketplace/sell')->where('signedIn', false));
        foreach (['workspace.index', 'workspace.shop', 'workspace.brokering', 'sell.start'] as $route) {
            $this->get(route($route))->assertRedirect(route('login'));
        }
        $this->post(route('sell.store'), $this->details())->assertRedirect(route('login'));
        $this->assertDatabaseCount('seller_profiles', 0);
    }

    public function test_opening_creates_one_shop_on_the_same_identity_without_changing_verification_or_role(): void
    {
        $user = User::factory()->create(['phone' => '+256700000000'])->refresh();
        $identity = $user->only(['id', 'name', 'email', 'password', 'phone', 'email_verified_at', 'role', 'can_broker']);
        $this->actingAs($user)->post(route('sell.store'), $this->details())->assertRedirect(route('workspace.index'))->assertSessionHasNoErrors();

        $user->refresh();
        $shop = $user->sellerProfile;
        $this->assertNotNull($shop);
        $this->assertEquals($identity, $user->only(array_keys($identity)));
        $this->assertTrue($user->canSell());
        $this->assertFalse($user->canBroker());
        $this->assertSame($user->id, $shop->owner->id);
        $this->assertDatabaseHas('shop_memberships', ['shop_id' => $shop->id, 'user_id' => $user->id, 'role' => 'owner']);
        $this->assertDatabaseCount('users', 1);
        $this->assertFalse($shop->is_verified);
        $this->assertFalse($shop->is_accepting_brokers);
        foreach (['broker_pricing_model', 'default_commission_rate', 'max_markup_percent', 'min_order_value'] as $field) {
            $this->assertNull($shop->getAttribute($field));
        }
        $this->get(route('sell'))->assertRedirect(route('workspace.index'));
        $this->get(route('dashboard'))->assertRedirect(route('seller.dashboard'));
        $this->get(route('seller.dashboard'))->assertOk();
        $this->get(route('workspace.index'))->assertInertia(fn (Assert $page) => $page
            ->component('workspace/index')->where('workspaceContext.shop.name', 'Kampala Crafts')
            ->where('workspaceContext.canSell', true)->where('workspaceContext.canBroker', false)
            ->where('summary.products', 0)->missing('workspaceContext.shop.is_verified')
            ->missing('workspaceContext.shop.default_commission_rate'));
    }

    public function test_repeat_submission_is_idempotent_and_does_not_overwrite_an_existing_shop(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->post(route('sell.store'), $this->details())->assertSessionHasNoErrors();
        $this->post(route('sell.store'), [...$this->details(), 'business_name' => 'Stale second tab'])->assertRedirect(route('workspace.index'));
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('seller_profiles', 1);
        $this->assertDatabaseCount('shop_memberships', 1);
        $this->assertDatabaseHas('seller_profiles', ['user_id' => $user->id, 'business_name' => 'Kampala Crafts']);
    }

    public function test_brokers_and_capability_based_brokers_keep_their_access_when_opening_a_shop(): void
    {
        foreach ([UserRole::Broker, UserRole::Customer] as $role) {
            $user = User::factory()->create();
            $user->forceFill(['role' => $role, 'can_broker' => true])->save();
            $this->actingAs($user)->post(route('sell.store'), $this->details())->assertSessionHasNoErrors();
            $user->refresh();
            $this->assertSame($role, $user->role);
            $this->assertTrue($user->canBroker());
            $this->assertTrue($user->canSell());
            $this->get(route('workspace.brokering'))->assertInertia(fn (Assert $page) => $page
                ->component('workspace/brokering')->where('workspaceContext.canBroker', true)
                ->where('workspaceContext.canSell', true));
        }
        $this->assertDatabaseCount('broker_applications', 0);
        $this->assertDatabaseCount('broker_listings', 0);
        $this->assertDatabaseCount('payouts', 0);
    }

    public function test_no_additional_verification_is_required_and_signup_preserves_the_selling_return_path(): void
    {
        $this->get(route('sell.start'))->assertRedirect(route('login'));
        $this->post(route('register.store'), [
            'name' => 'Shop owner', 'email' => 'new-shop@example.test',
            'password' => 'password', 'password_confirmation' => 'password',
        ])->assertRedirect(route('sell.start'));
        $this->get(route('sell.start'))->assertRedirect(route('sell'));
        $this->post(route('sell.store'), $this->details())->assertRedirect(route('workspace.index'));
        $user = User::query()->sole();
        $this->assertNull($user->email_verified_at);
        $this->assertSame(UserRole::Customer, $user->role);
        $this->get(route('workspace.index'))->assertOk();
    }

    public function test_login_returns_to_opening_and_a_buyer_can_use_the_workspace_before_opening(): void
    {
        $user = User::factory()->create();
        $this->get(route('sell.start'))->assertRedirect(route('login'));
        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertRedirect(route('sell.start'));
        $this->get(route('sell.start'))->assertRedirect(route('sell'));
        $this->get(route('workspace.index'))->assertInertia(fn (Assert $page) => $page
            ->component('workspace/index')->where('summary', null)->where('workspaceContext.shop', null));
        $this->get(route('seller.dashboard'))->assertRedirect(route('sell'));
        $this->getJson(route('seller.dashboard'))->assertForbidden();
        $this->post(route('seller.products.store'), ['name' => 'Not yet authorized'])->assertForbidden();
    }

    public function test_owner_verification_role_and_commercial_fields_cannot_be_forged(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);
        $forbidden = ['user_id' => 999, 'owner_id' => 999, 'shop_id' => 999, 'role' => 'superadmin',
            'can_sell' => true, 'can_broker' => true, 'is_verified' => true,
            'is_accepting_brokers' => true, 'broker_pricing_model' => 'markup',
            'default_commission_rate' => 1, 'max_markup_percent' => 1, 'min_order_value' => 1];
        $this->post(route('sell.store'), [...$this->details(), ...$forbidden])->assertSessionHasErrors(array_keys($forbidden));
        $this->post(route('sell.store'), ['business_name' => '   '])->assertSessionHasErrors('business_name');
        $this->assertDatabaseCount('seller_profiles', 0);
        $this->assertSame(UserRole::Customer, $user->fresh()->role);
        $this->assertFalse($user->fresh()->canSell());
    }

    public function test_membership_does_not_allow_a_different_user_to_take_over_a_shop_or_its_stock(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $shop = app(OpenShop::class)->handle($owner, $this->details());
        $otherShop = app(OpenShop::class)->handle($other, [...$this->details(), 'business_name' => 'Other shop']);
        ShopMembership::create(['shop_id' => $shop->id, 'user_id' => $other->id, 'role' => 'owner']);
        $this->assertTrue(Gate::forUser($owner)->allows('update', $shop));
        $this->assertTrue(Gate::forUser($other)->denies('view', $shop));
        $this->assertTrue(Gate::forUser($other)->denies('update', $shop));
        $this->actingAs($other)->patch(route('seller.store-settings.update'), [
            ...$this->details(), 'user_id' => $owner->id,
        ])->assertSessionHasErrors('user_id');
        $this->patch(route('seller.store-settings.update'), [...$this->details(), 'business_name' => 'Updated other shop'])->assertSessionHasNoErrors();
        $this->assertSame('Kampala Crafts', $shop->fresh()->business_name);
        $this->assertSame('Updated other shop', $otherShop->fresh()->business_name);

        $product = $owner->products()->create(['name' => 'Owner stock', 'price' => '1000', 'stock_quantity' => 5]);
        $this->post(route('seller.products.archive', $product))->assertForbidden();
        $this->assertSame($owner->id, $product->fresh()->seller_id);
    }

    public function test_opening_rolls_back_both_the_shop_and_capability_if_membership_creation_fails(): void
    {
        $user = User::factory()->create();
        ShopMembership::creating(function (): void {
            throw new RuntimeException('Membership insert failed');
        });
        try {
            app(OpenShop::class)->handle($user, $this->details());
            $this->fail('Expected membership creation to fail.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Membership insert failed', $exception->getMessage());
        } finally {
            ShopMembership::flushEventListeners();
        }
        $this->assertDatabaseCount('seller_profiles', 0);
        $this->assertDatabaseCount('shop_memberships', 0);
        $this->assertFalse($user->fresh()->canSell());
    }

    public function test_migration_backfills_real_owners_and_preserves_existing_shop_terms_and_records(): void
    {
        $owner = User::factory()->create();
        $shop = SellerProfile::create([
            'user_id' => $owner->id, 'business_name' => 'Existing shop',
            'broker_pricing_model' => 'commission', 'default_commission_rate' => '12.34',
            'max_markup_percent' => '8.00', 'min_order_value' => '900.00', 'is_verified' => true,
        ]);
        $before = $shop->fresh()->getAttributes();
        $migration = require database_path('migrations/2026_12_02_000005_add_shop_memberships.php');
        $migration->down();
        $migration->up();
        $this->assertSame($before, $shop->fresh()->getAttributes());
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('seller_profiles', 1);
        $this->assertDatabaseCount('products', 0);
        $this->assertDatabaseHas('shop_memberships', ['shop_id' => $shop->id, 'user_id' => $owner->id, 'role' => 'owner']);
    }

    /** @return array<string, string> */
    private function details(): array
    {
        return ['business_name' => 'Kampala Crafts', 'category' => 'home-living', 'location' => 'Kampala', 'description' => 'Handmade baskets.'];
    }
}
