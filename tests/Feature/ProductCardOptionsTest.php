<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Support\Catalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** What a product card needs to know to add straight to the cart, or to send the shopper to choose. */
class ProductCardOptionsTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    private function card(Product $product): array
    {
        return Catalog::card(Product::query()->with(['variants', 'seller.sellerProfile', 'primaryImage'])->findOrFail($product->id));
    }

    public function test_a_product_without_options_needs_no_choice(): void
    {
        $card = $this->card($this->productFor());

        $this->assertFalse($card['hasOptions']);
        $this->assertNull($card['variantId']);
    }

    public function test_a_single_option_is_added_to_the_cart_without_asking(): void
    {
        $product = $this->productFor();
        $variant = $product->variants()->create(['size' => '45', 'color' => 'blue', 'stock_quantity' => 12]);

        $card = $this->card($product);
        $this->assertFalse($card['hasOptions']);
        $this->assertSame($variant->id, $card['variantId']);

        $this->actingAs($this->person())
            ->post('/cart', ['product_id' => $product->id, 'product_variant_id' => $card['variantId'], 'quantity' => 1])
            ->assertSessionHasNoErrors();
        $this->assertDatabaseHas('cart_items', ['product_id' => $product->id, 'product_variant_id' => $variant->id]);
    }

    public function test_two_options_still_ask_the_shopper_to_choose(): void
    {
        $product = $this->productFor();
        $product->variants()->create(['size' => 'M', 'stock_quantity' => 3]);
        $product->variants()->create(['size' => 'L', 'stock_quantity' => 3]);

        $card = $this->card($product);

        $this->assertTrue($card['hasOptions']);
        $this->assertNull($card['variantId']);
    }
}
