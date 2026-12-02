<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\User;
use App\Services\CartService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class GuestCartTest extends TestCase
{
    use RefreshDatabase;

    private function product(array $attributes = []): Product
    {
        return User::factory()->create(['role' => UserRole::Seller])->products()->create([
            'name' => 'Guest cart product',
            'price' => 35000,
            'category' => 'home-living',
            'status' => ProductStatus::Approved,
            ...$attributes,
        ]);
    }

    public function test_guest_can_add_view_update_and_remove_from_the_existing_cart(): void
    {
        $product = $this->product();
        $key = CartItem::lineKey($product->id, null, null);
        foreach ([1, 2] as $quantity) {
            $this->from('/products')->post(route('cart.store'), [
                'product_id' => $product->id,
                'quantity' => $quantity,
                'price' => 1,
            ])->assertRedirect('/products')->assertSessionHasNoErrors();
        }
        $this->assertGuest();
        $this->assertDatabaseCount('cart_items', 0);
        $product->update(['price' => 40000]);
        $this->get(route('cart.index'))->assertInertia(fn (Assert $page) => $page
            ->component('cart/index')->where('auth.user', null)->where('cartCount', 3)
            ->has('items', 1)->where('items.0.id', $key)
            ->where('items.0.unitPrice', 40000)->where('items.0.lineTotal', 120000));
        $this->patch(route('cart.update', $key), ['quantity' => 4])->assertSessionHasNoErrors();
        $this->get(route('cart.index'))->assertInertia(fn (Assert $page) => $page->where('cartCount', 4));
        $this->delete(route('cart.destroy', $key))->assertSessionHasNoErrors();
        $this->get(route('cart.index'))->assertInertia(fn (Assert $page) => $page->has('items', 0)->where('cartCount', 0));
    }

    public function test_guest_checkout_requires_login_and_returns_to_the_cart_with_items_merged_once(): void
    {
        $product = $this->product();
        $buyer = User::factory()->create();
        app(CartService::class)->add($buyer, $product, null, null, 1);
        $this->post(route('cart.store'), ['product_id' => $product->id, 'quantity' => 2]);
        $this->get(route('cart.checkout'))->assertRedirect(route('login'));
        $this->post(route('login.store'), ['email' => $buyer->email, 'password' => 'password'])
            ->assertSessionHasNoErrors()->assertRedirect(route('cart.checkout'));
        $this->assertAuthenticatedAs($buyer);
        $this->get(route('cart.checkout'))->assertRedirect(route('cart.index', ['checkout' => 1]));
        $this->get(route('cart.index'))->assertInertia(fn (Assert $page) => $page
            ->has('items', 1)->where('items.0.quantity', 3)->where('cartCount', 3));
        $this->assertFalse(session()->has(CartService::GUEST_KEY));
        $this->assertDatabaseCount('cart_items', 1);
        $this->get(route('cart.index'));
        $this->assertSame(3, CartItem::query()->firstOrFail()->quantity);
    }

    public function test_guest_cannot_modify_an_account_cart_or_another_sessions_items(): void
    {
        $product = $this->product();
        $buyer = User::factory()->create();
        $item = app(CartService::class)->add($buyer, $product, null, null, 1);
        $this->patch(route('cart.update', $item), ['quantity' => 10])->assertNotFound();
        $this->delete(route('cart.destroy', $item))->assertNotFound();
        $this->post(route('cart.store'), ['product_id' => $product->id, 'quantity' => 2]);
        $this->flushSession();
        $key = CartItem::lineKey($product->id, null, null);
        $this->patch(route('cart.update', $key), ['quantity' => 10])->assertNotFound();
        $this->delete(route('cart.destroy', $key))->assertNotFound();
        $this->assertSame(1, $item->fresh()->quantity);
    }

    public function test_guest_cart_validates_stock_and_keeps_variant_lines_separate(): void
    {
        $product = $this->product();
        $small = $product->variants()->create(['size' => 'S', 'stock_quantity' => 3, 'price' => 30000]);
        $large = $product->variants()->create(['size' => 'L', 'stock_quantity' => 5, 'price' => 45000]);
        $this->post(route('cart.store'), ['product_id' => $product->id, 'quantity' => 1])
            ->assertSessionHasErrors('product_variant_id');
        foreach ([$small, $large] as $variant) {
            $this->post(route('cart.store'), ['product_id' => $product->id, 'product_variant_id' => $variant->id, 'quantity' => 2])
                ->assertSessionHasNoErrors();
        }
        $this->post(route('cart.store'), ['product_id' => $product->id, 'product_variant_id' => $small->id, 'quantity' => 2])
            ->assertSessionHasErrors('quantity');
        $this->patch(route('cart.update', CartItem::lineKey($product->id, null, $small->id)), ['quantity' => 4])
            ->assertSessionHasErrors('quantity');
        $this->get(route('cart.index'))->assertInertia(fn (Assert $page) => $page
            ->has('items', 2)->where('cartCount', 4)->where('items.0.unitPrice', 30000)->where('items.1.unitPrice', 45000));
        $buyer = User::factory()->create();
        $this->post(route('login.store'), ['email' => $buyer->email, 'password' => 'password'])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('cart_items', 2);
        $this->assertSame([$small->id, $large->id], CartItem::query()->orderBy('id')->pluck('product_variant_id')->all());
    }

    public function test_login_handles_stock_changes_without_blocking_authentication(): void
    {
        $product = $this->product(['stock_quantity' => 5]);
        $unpublished = $this->product();
        $this->post(route('cart.store'), ['product_id' => $product->id, 'quantity' => 4]);
        $this->post(route('cart.store'), ['product_id' => $unpublished->id, 'quantity' => 1]);
        $product->update(['stock_quantity' => 2]);
        $unpublished->update(['status' => ProductStatus::PendingReview]);
        $buyer = User::factory()->create();
        $this->post(route('login.store'), ['email' => $buyer->email, 'password' => 'password'])->assertSessionHasNoErrors();
        $this->assertAuthenticatedAs($buyer);
        $this->assertDatabaseCount('cart_items', 1);
        $this->assertSame(2, CartItem::query()->firstOrFail()->quantity);
        $this->get(route('cart.index'))->assertInertia(fn (Assert $page) => $page->where('notice', fn ($notice) => is_string($notice)));
    }

    public function test_guests_cannot_place_orders_or_add_unpublished_products(): void
    {
        $product = $this->product(['status' => ProductStatus::PendingReview]);
        $this->post(route('cart.store'), ['product_id' => $product->id, 'quantity' => 1])->assertSessionHasErrors('product_id');
        $this->post(route('orders.checkout'), ['product_id' => $product->id, 'quantity' => 1])->assertRedirect(route('login'));
        $this->assertDatabaseCount('orders', 0);
    }
}
