<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class HomeSectionsTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seller = User::factory()->create(['role' => UserRole::Seller]);
    }

    /** @param array<string, mixed> $attributes */
    private function product(string $name, array $attributes = [], bool $photo = true): Product
    {
        $product = $this->seller->products()->create([
            'name' => $name, 'category' => 'fashion', 'price' => '40000.00',
            'status' => ProductStatus::Approved, ...$attributes,
        ]);

        if ($photo) {
            $product->images()->create([
                'path' => "products/{$product->id}/a.webp", 'thumbnail_path' => "products/{$product->id}/a-thumb.webp",
                'disk' => 'public', 'is_primary' => true, 'position' => 0,
            ]);
        }

        return $product;
    }

    public function test_category_cards_group_types_that_have_photos(): void
    {
        $this->product('Dress', ['subcategory' => 'Dresses']);
        $this->product('Bag', ['subcategory' => 'Bags']);
        $this->product('Shoes without photo', ['subcategory' => 'Shoes'], photo: false);
        // One type only: not enough for a card.
        $this->product('Phone', ['category' => 'gadget', 'subcategory' => 'Phones']);

        $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
            ->has('categoryGroups', 1)
            ->where('categoryGroups.0.id', 'fashion')
            ->has('categoryGroups.0.tiles', 2)
            ->where('categoryGroups.0.tiles.0.href', '/category/fashion?subcategory=Bags'));
    }

    public function test_made_in_uganda_row_and_filter_across_all_products(): void
    {
        $local = $this->product('Bark cloth bag');
        $local->details()->create(['name' => 'feature', 'value' => 'made-in-uganda']);
        $this->product('Imported bag');

        $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
            ->has('madeInUganda', 1)
            ->where('madeInUganda.0.name', 'Bark cloth bag'));

        $this->get('/products?feature=made-in-uganda')->assertInertia(fn (Assert $page) => $page
            ->where('products.total', 1)
            ->where('facets.1.key', 'feature'));
    }

    public function test_recently_viewed_returns_published_cards_in_the_order_given(): void
    {
        $first = $this->product('First');
        $second = $this->product('Second');
        $hidden = $this->product('Hidden', ['status' => ProductStatus::PendingReview]);

        $this->getJson(route('catalog.viewed', ['ids' => "{$second->id},{$hidden->id},{$first->id},abc"]))
            ->assertOk()
            ->assertJsonCount(2)
            ->assertJsonPath('0.name', 'Second')
            ->assertJsonPath('1.name', 'First');
    }
}
