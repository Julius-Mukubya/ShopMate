<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\CartService;
use Illuminate\Database\UniqueConstraintViolationException;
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

    public function test_adding_the_same_item_again_grows_one_line(): void
    {
        [$buyer, $product, $variantProduct, $variant, $listing] = $this->lineScenario();

        foreach ([[$product, null, null], [$product, null, $listing], [$variantProduct, $variant, null]] as [$item, $option, $offer]) {
            foreach ([1, 2] as $quantity) {
                app(CartService::class)->add($buyer, $item, $option, $offer?->id, $quantity);
            }
        }

        // One direct, one broker offer and one option: three lines of three.
        $this->assertSame([3, 3, 3], CartItem::query()->orderBy('id')->pluck('quantity')->all());
    }

    public function test_the_database_refuses_a_duplicate_line(): void
    {
        [$buyer, $product, $variantProduct, $variant, $listing] = $this->lineScenario();

        $cases = [
            'direct, no options' => ['product_id' => $product->id],
            'broker offer, no options' => ['product_id' => $product->id, 'broker_listing_id' => $listing->id],
            'with an option' => ['product_id' => $variantProduct->id, 'product_variant_id' => $variant->id],
        ];

        foreach ($cases as $label => $line) {
            $line += ['user_id' => $buyer->id, 'quantity' => 1];
            CartItem::query()->create($line);

            try {
                CartItem::query()->create($line);
                $this->fail("A duplicate line was saved: {$label}");
            } catch (UniqueConstraintViolationException) {
                // Expected.
            }
        }

        $this->assertDatabaseCount('cart_items', 3);
    }

    /** @return array{User, Product, Product, ProductVariant, BrokerListing} */
    private function lineScenario(): array
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker]);
        [$product, $variantProduct] = array_map(fn (string $name): Product => $seller->products()->create([
            'name' => $name,
            'price' => 1000,
            'status' => ProductStatus::Approved,
        ]), ['Plain', 'With sizes']);
        $variant = $variantProduct->variants()->create(['size' => 'M']);

        $application = BrokerApplication::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $seller->id,
            'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => 'markup',
        ]);
        $listing = BrokerListing::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $seller->id,
            'product_id' => $product->id,
            'broker_application_id' => $application->id,
            'markup_percent' => 10,
            'listing_price' => 1100,
            'status' => 'active',
        ]);

        return [User::factory()->create(), $product, $variantProduct, $variant, $listing];
    }
}
