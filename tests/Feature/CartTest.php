<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CartTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_add_update_and_remove_cart_items(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $customer = User::factory()->create(['role' => UserRole::Customer]);

        $product = $seller->products()->create([
            'name' => 'Handmade Candle',
            'category' => 'home-living',
            'price' => '35000.00',
            'status' => ProductStatus::Approved,
        ]);

        $this->actingAs($customer)->post(route('cart.store'), [
            'product_id' => $product->id,
            'quantity' => 2,
        ])->assertSessionHasNoErrors();

        $item = CartItem::query()->firstOrFail();
        $this->assertSame(2, $item->quantity);

        $this->actingAs($customer)
            ->get(route('cart.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('cart/index')
                ->where('cartCount', 2)
                ->has('items', 1));

        $this->actingAs($customer)
            ->patch(route('cart.update', $item), ['quantity' => 4])
            ->assertSessionHasNoErrors();
        $this->assertSame(4, $item->fresh()?->quantity);

        $this->actingAs($customer)
            ->delete(route('cart.destroy', $item))
            ->assertSessionHasNoErrors();
        $this->assertDatabaseCount('cart_items', 0);
    }
}
