<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\User;
use App\Models\WishlistItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WishlistTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_toggle_and_view_wishlist(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $customer = User::factory()->create(['role' => UserRole::Customer]);

        $product = $seller->products()->create([
            'name' => 'Silk Scarf',
            'category' => 'fashion',
            'price' => '45000.00',
            'status' => ProductStatus::Approved,
        ]);

        $this->actingAs($customer)->post(route('wishlist.toggle'), [
            'product_id' => $product->id,
        ])->assertSessionHasNoErrors();

        $this->assertSame(1, WishlistItem::query()->count());

        $this->actingAs($customer)
            ->get(route('wishlist.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('wishlist/index')
                ->where('wishlistCount', 1)
                ->has('items', 1));

        // Toggling again removes it
        $this->actingAs($customer)->post(route('wishlist.toggle'), [
            'product_id' => $product->id,
        ])->assertSessionHasNoErrors();

        $this->assertSame(0, WishlistItem::query()->count());
    }
}
