<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;
use App\Seo\ProductSeo;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductCatalogPageTest extends TestCase
{
    use RefreshDatabase;

    private function product(string $name, array $attributes = []): Product
    {
        return User::factory()->create(['role' => UserRole::Seller])->products()->create([
            'name' => $name,
            'price' => '50000.00',
            'status' => ProductStatus::Approved,
            ...$attributes,
        ]);
    }

    public function test_an_empty_marketplace_shows_nothing_invented(): void
    {
        $this->get(route('home'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('home')
                ->has('products', 0)
                ->missing('shops')
                ->has('requests', 0));

        $this->get(route('catalog.index'))
            ->assertInertia(fn (Assert $page) => $page->has('products.data', 0));
    }

    public function test_only_published_products_are_listed_with_real_ratings(): void
    {
        $visible = $this->product('Visible Kettle');
        $this->product('Waiting Kettle', ['status' => ProductStatus::PendingReview]);
        $archived = $this->product('Old Kettle', ['archived_at' => now()]);

        $this->get(route('catalog.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('products.data', 1)
                ->where('products.data.0.id', $visible->id)
                ->where('products.data.0.rating', null)
                ->where('products.data.0.isVerified', false)
                ->where('products.data.0.image', null));

        // An archived listing is permanently gone (410), which tells search engines to drop it.
        $this->get(route('catalog.product.show', $archived->id))->assertStatus(410);
    }

    public function test_search_filters_and_pagination_work_on_the_database(): void
    {
        config(['catalog.per_page' => 2]);
        $this->product('Blue Kettle', ['category' => 'home-living', 'price' => '30000.00']);
        $this->product('Red Kettle', ['category' => 'home-living', 'price' => '90000.00']);
        $this->product('Phone', ['category' => 'gadget']);

        $this->get(route('catalog.index', ['search' => 'KETTLE', 'sort' => 'price-asc']))
            ->assertInertia(fn (Assert $page) => $page
                ->where('products.total', 2)
                ->where('products.data.0.name', 'Blue Kettle'));

        $this->get(route('categories.show', 'home-living').'?max=50000')
            ->assertInertia(fn (Assert $page) => $page->where('products.total', 1));

        $this->get(route('catalog.index', ['page' => 2]))
            ->assertInertia(fn (Assert $page) => $page->has('products.data', 1));

        $this->get(route('home', ['search' => 'phone']))
            ->assertRedirect(route('catalog.index', ['search' => 'phone']));
    }

    public function test_old_slug_links_redirect_and_unknown_slugs_are_not_found(): void
    {
        $product = $this->product('Linked Item');

        $this->get(route('products.show', $product->slug))
            ->assertStatus(301)
            ->assertRedirect(ProductSeo::path($product));

        $this->get(route('products.show', 'not-a-real-product'))->assertNotFound();
    }

    public function test_homepage_rows_never_repeat_a_product(): void
    {
        $photo = function (Product $product): Product {
            $product->images()->create([
                'path' => "products/{$product->id}/a.webp", 'thumbnail_path' => "products/{$product->id}/a-thumb.webp",
                'disk' => 'public', 'is_primary' => true, 'position' => 0,
            ]);

            return $product;
        };
        for ($i = 1; $i <= 7; $i++) {
            $photo($this->product("Deal {$i}", ['compare_at_price' => '60000.00']));
        }
        for ($i = 1; $i <= 3; $i++) {
            $photo($this->product("Local {$i}"))->details()->create(['name' => 'feature', 'value' => 'made-in-uganda']);
        }
        $this->product('No photo');
        $this->product('Waiting', ['status' => ProductStatus::PendingReview]);

        $this->get(route('home'))->assertInertia(function (Assert $page): void {
            $props = $page->toArray()['props'];
            $ids = [...array_column($props['deals'], 'id'), ...array_column($props['products'], 'id'), ...array_column($props['madeInUganda'], 'id')];

            $this->assertCount(5, $props['deals']);
            $this->assertCount(3, $props['madeInUganda']);
            // The two deals left over, then nothing else with a photo.
            $this->assertCount(2, $props['products']);
            $this->assertSame($ids, array_values(array_unique($ids)));
            $this->assertEqualsCanonicalizing($ids, $props['shownIds']);
        });
    }
}
