<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;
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
                ->has('shops', 0)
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

        $this->get(route('catalog.product.show', $archived->id))->assertNotFound();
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
            ->assertRedirect(route('catalog.product.show', $product->id));

        $this->get(route('products.show', 'not-a-real-product'))->assertNotFound();
    }

    public function test_the_homepage_groups_real_products_into_collections(): void
    {
        $phone = $this->product('Phone', ['category' => 'gadget']);
        $this->product('Dress', ['category' => 'fashion']);
        $this->product('Waiting Radio', ['category' => 'gadget', 'status' => ProductStatus::PendingReview]);

        $this->get(route('home'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('products', 2)
                ->has('collections.gadget', 1)
                ->where('collections.gadget.0.id', $phone->id)
                ->has('collections.fashion', 1)
                ->has('collections.home-living', 0));
    }
}
