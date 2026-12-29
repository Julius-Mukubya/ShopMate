<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/** Only customer accounts place orders. Suppliers, brokers and staff run the marketplace and do not shop in it. */
class OrderingRulesTest extends TestCase
{
    use RefreshDatabase;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $owner = User::factory()->create(['role' => UserRole::Seller, 'can_sell' => true]);
        SellerProfile::query()->create(['user_id' => $owner->id, 'business_name' => 'Kampala Bags']);
        $this->product = $owner->products()->create([
            'name' => 'Leather Bag', 'price' => '95000.00', 'status' => ProductStatus::Approved, 'category' => 'fashion',
            'description' => 'A bag.', 'stock_quantity' => 8,
        ]);
    }

    private function add(?User $user): TestResponse
    {
        $request = $user === null ? $this : $this->actingAs($user);

        return $request->post(route('cart.store'), ['product_id' => $this->product->id, 'quantity' => 1]);
    }

    public function test_a_customer_and_a_visitor_can_add_to_the_cart_and_open_checkout(): void
    {
        $customer = User::factory()->create(['role' => UserRole::Customer]);

        $this->add($customer)->assertSessionHasNoErrors();
        $this->assertSame(1, CartItem::query()->where('user_id', $customer->id)->count());
        $this->actingAs($customer)->get(route('checkout.show'))->assertOk();
        $this->assertTrue($customer->canPlaceOrders());

        auth()->logout();
        $this->add(null)->assertSessionHasNoErrors();
    }

    public function test_suppliers_brokers_and_staff_cannot_place_orders(): void
    {
        $accounts = [
            'supplier' => User::factory()->create(['role' => UserRole::Seller, 'can_sell' => true]),
            'broker' => User::factory()->create(['role' => UserRole::Broker, 'can_broker' => true]),
            'operations' => User::factory()->create(['role' => UserRole::Operations]),
            'superadmin' => User::factory()->create(['role' => UserRole::Superadmin]),
            // Approved to sell while the role still says customer.
            'approved customer' => User::factory()->create(['role' => UserRole::Customer, 'can_sell' => true]),
        ];

        foreach ($accounts as $name => $account) {
            $this->assertFalse($account->canPlaceOrders(), $name);

            $this->add($account)->assertForbidden();
            $this->assertSame(0, CartItem::query()->where('user_id', $account->id)->count(), "{$name} must not end up with a cart.");
            $this->actingAs($account)->get(route('checkout.show'))->assertRedirect(route('dashboard'));
            $this->actingAs($account)->post(route('checkout.store'), [])->assertForbidden();
            $this->actingAs($account)->post(route('orders.checkout'), [])->assertForbidden();
        }
    }

    public function test_my_orders_leads_a_supplier_and_a_broker_to_their_own_business_orders(): void
    {
        $supplier = User::factory()->create(['role' => UserRole::Seller, 'can_sell' => true]);
        $broker = User::factory()->create(['role' => UserRole::Broker, 'can_broker' => true]);
        $staff = User::factory()->create(['role' => UserRole::Support]);
        $customer = User::factory()->create(['role' => UserRole::Customer]);

        $this->actingAs($supplier)->get('/orders')->assertRedirect(route('seller.dashboard', ['view' => 'orders']));
        // The link must lead to a page, not to the JSON that feeds it.
        $this->actingAs($supplier)->get(route('seller.dashboard', ['view' => 'orders']))->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('seller/dashboard'));
        $this->actingAs($broker)->get('/orders')->assertRedirect(route('broker.dashboard', ['section' => 'orders']));
        $this->actingAs($staff)->get('/orders')->assertRedirect(route('dashboard'));
        $this->actingAs($customer)->get('/orders')->assertOk();

        $props = fn (User $user): array => $this->actingAs($user)->get('/')->assertOk()->viewData('page')['props'];

        $this->assertTrue($props($customer)['canOrder']);
        $this->assertSame('/orders', $props($customer)['ordersHref']);
        $this->assertFalse($props($supplier)['canOrder']);
        $this->assertSame('/seller/dashboard?view=orders', $props($supplier)['ordersHref']);
        $this->assertSame('/broker/dashboard?section=orders', $props($broker)['ordersHref']);
        $this->assertNull($props($staff)['ordersHref']);
    }

    public function test_a_visitor_who_is_not_signed_in_still_sees_the_shop_controls(): void
    {
        $props = $this->get('/')->assertOk()->viewData('page')['props'];

        $this->assertTrue($props['canOrder']);
        $this->assertSame('/orders', $props['ordersHref']);
    }
}
