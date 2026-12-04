<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SearchSuggestionsTest extends TestCase
{
    use RefreshDatabase;

    private function shop(string $name, bool $verified = false): User
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        SellerProfile::query()->create([
            'user_id' => $seller->id, 'business_name' => $name, 'category' => 'fashion',
            'location' => 'Kampala', 'is_verified' => $verified,
        ]);

        return $seller;
    }

    private function product(User $seller, string $name, bool $photo = true): void
    {
        $product = $seller->products()->create([
            'name' => $name, 'category' => 'fashion', 'price' => '25000.00', 'status' => ProductStatus::Approved,
        ]);

        if ($photo) {
            $product->images()->create([
                'path' => "products/{$product->id}/a.webp", 'thumbnail_path' => "products/{$product->id}/a-thumb.webp",
                'disk' => 'public', 'is_primary' => true, 'position' => 0,
            ]);
        }
    }

    public function test_it_returns_matching_products_shops_and_categories(): void
    {
        $seller = $this->shop('Red Dress House', true);
        $this->product($seller, 'Red dress');
        $this->product($seller, 'Red dress without photo', false);
        $this->product($this->shop('Other Shop'), 'Blue shirt');

        $this->getJson('/search/suggestions?q=red')
            ->assertOk()
            ->assertJsonPath('query', 'red')
            ->assertJsonPath('productTotal', 1)
            ->assertJsonCount(1, 'products')
            ->assertJsonPath('products.0.name', 'Red dress')
            ->assertJsonPath('products.0.seller', 'Red Dress House')
            ->assertJsonPath('shopTotal', 1)
            ->assertJsonPath('shops.0.name', 'Red Dress House')
            ->assertJsonPath('shops.0.isVerified', true);

        $this->getJson('/search/suggestions?q=fash')->assertOk()->assertJsonPath('categories.0.id', 'fashion');
    }

    public function test_short_or_unmatched_searches_return_nothing(): void
    {
        $this->product($this->shop('Red Dress House'), 'Red dress');

        $this->getJson('/search/suggestions?q=r')->assertOk()->assertJsonCount(0, 'products');
        $this->getJson('/search/suggestions')->assertOk()->assertJsonPath('productTotal', 0);
        $this->getJson('/search/suggestions?q=zzzz')->assertOk()
            ->assertJsonCount(0, 'products')->assertJsonCount(0, 'shops')->assertJsonPath('productTotal', 0);
    }
}
