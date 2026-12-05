<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductFiltersTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seller = User::factory()->create(['role' => UserRole::Seller]);
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @param  array<string, list<string>>  $details
     * @param  list<array{0: string|null, 1: string|null}>  $variants
     */
    private function product(string $name, array $attributes = [], array $details = [], array $variants = []): Product
    {
        $product = $this->seller->products()->create([
            'name' => $name,
            'category' => 'fashion',
            'price' => '40000.00',
            'status' => ProductStatus::Approved,
            ...$attributes,
        ]);

        foreach ($details as $detail => $values) {
            foreach ($values as $value) {
                $product->details()->create(['name' => $detail, 'value' => $value]);
            }
        }

        foreach ($variants as [$size, $color]) {
            $product->variants()->create(['size' => $size, 'color' => $color, 'stock_quantity' => 5]);
        }

        return $product;
    }

    /** @return list<string> */
    private function names(string $url): array
    {
        $names = [];
        $this->get($url)->assertOk()->assertInertia(function (Assert $page) use (&$names): void {
            $names = collect($page->toArray()['props']['products']['data'])->pluck('name')->sort()->values()->all();
        });

        return $names;
    }

    public function test_details_narrow_the_list_and_values_within_one_filter_widen_it(): void
    {
        $this->product('Kitenge Dress', ['subcategory' => 'Dresses'], ['material' => ['kitenge'], 'occasion' => ['church', 'party']]);
        $this->product('Cotton Dress', ['subcategory' => 'Dresses'], ['material' => ['cotton'], 'occasion' => ['casual']]);
        $this->product('Linen Shirt', ['subcategory' => 'Tops & shirts'], ['material' => ['linen'], 'occasion' => ['church']]);

        $this->assertSame(['Kitenge Dress', 'Linen Shirt'], $this->names('/category/fashion?occasion=church'));
        $this->assertSame(['Cotton Dress', 'Kitenge Dress'], $this->names('/category/fashion?material=kitenge,cotton'));
        $this->assertSame(['Kitenge Dress'], $this->names('/category/fashion?subcategory=Dresses&occasion=church'));
        // Unknown values are ignored rather than matching nothing.
        $this->assertCount(3, $this->names('/category/fashion?material=gold-plated-unicorn'));
    }

    public function test_price_range_and_type_combine_for_shop_by_price(): void
    {
        $this->product('Cheap Dress', ['subcategory' => 'Dresses', 'price' => '30000.00']);
        $this->product('Dear Dress', ['subcategory' => 'Dresses', 'price' => '90000.00']);
        $this->product('Cheap Shoes', ['subcategory' => 'Shoes', 'price' => '30000.00']);

        $this->assertSame(['Cheap Dress'], $this->names('/category/fashion?max=50000&subcategory=Dresses'));
    }

    public function test_colour_and_size_come_from_options_ignoring_case(): void
    {
        $this->product('Blue Jeans', [], [], [['32', 'Blue'], ['34', 'Blue']]);
        $this->product('Red Sneakers', [], [], [['42', 'Red']]);

        $this->assertSame(['Blue Jeans'], $this->names('/category/fashion?color=blue'));
        $this->assertSame(['Red Sneakers'], $this->names('/category/fashion?size=42'));
    }

    public function test_deals_show_only_real_discounts_with_the_percentage(): void
    {
        // The homepage only shows products with a photo.
        $this->product('Sale Bag', ['price' => '75000.00', 'compare_at_price' => '100000.00'])
            ->images()->create([
                'path' => 'products/x/a.webp', 'thumbnail_path' => 'products/x/a-thumb.webp',
                'disk' => 'public', 'is_primary' => true, 'position' => 0,
            ]);
        $this->product('Full Price Bag', ['price' => '75000.00']);

        $this->get('/category/fashion?deals=1')->assertInertia(fn (Assert $page) => $page
            ->where('products.total', 1)
            ->where('products.data.0.name', 'Sale Bag')
            ->where('products.data.0.compareAtPrice', 100000)
            ->where('products.data.0.discountPercent', 25));

        $this->get(route('home'))->assertInertia(fn (Assert $page) => $page
            ->has('deals', 1)
            ->where('deals.0.name', 'Sale Bag'));
    }

    public function test_facets_offer_only_options_some_product_has(): void
    {
        $this->product('Kitenge Dress', ['subcategory' => 'Dresses'], ['material' => ['kitenge'], 'brand' => ['Zuri Wear']]);

        $this->get('/category/fashion')->assertInertia(function (Assert $page): void {
            $facets = collect($page->toArray()['props']['facets'])->keyBy('key');

            $this->assertSame(['Dresses'], collect($facets['subcategory']['options'])->pluck('value')->all());
            $this->assertSame(['kitenge'], collect($facets['material']['options'])->pluck('value')->all());
            $this->assertSame(['Zuri Wear'], collect($facets['brand']['options'])->pluck('value')->all());
            $this->assertFalse($facets->has('occasion'));
        });

        // All products: categories to choose from, with counts.
        $this->get('/products')->assertInertia(fn (Assert $page) => $page
            ->where('facets.0.key', 'category')
            ->where('facets.0.options.0.value', 'fashion')
            ->where('facets.0.options.0.count', 1));
    }

    public function test_sellers_save_details_that_apply_to_the_category(): void
    {
        $this->actingAs($this->seller)->post(route('seller.products.store'), [
            'name' => 'Kitenge Dress',
            'description' => 'A bright kitenge dress.',
            'images' => [UploadedFile::fake()->image('dress.jpg')],
            'category' => 'fashion',
            'subcategory' => 'Dresses',
            'price' => 85000,
            'compare_at_price' => 100000,
            'stock_quantity' => 4,
            'details' => [
                'audience' => 'women',
                'occasion' => ['introduction', 'church'],
                'brand' => '  Zuri   Wear ',
            ],
        ])->assertSessionHasNoErrors();

        $product = Product::query()->firstOrFail();
        $this->assertSame('100000.00', $product->compare_at_price);
        $this->assertSame(15, $product->discountPercent());
        $this->assertEqualsCanonicalizing(
            ['audience' => ['women'], 'occasion' => ['introduction', 'church'], 'brand' => ['Zuri Wear']],
            $product->detailValues(),
        );

        // Electronics has no "occasion": it is dropped, not stored.
        $this->actingAs($this->seller)->post(route('seller.products.store'), [
            'name' => 'Phone', 'description' => 'A phone.', 'images' => [UploadedFile::fake()->image('phone.jpg')], 'category' => 'gadget', 'price' => 500000, 'stock_quantity' => 2,
            'details' => ['brand' => 'Tecno', 'occasion' => ['wedding']],
        ])->assertSessionHasNoErrors();

        $this->assertSame(['brand' => ['Tecno']], Product::query()->where('name', 'Phone')->firstOrFail()->detailValues());
    }

    public function test_invalid_details_and_fake_discounts_are_rejected(): void
    {
        $this->actingAs($this->seller)->post(route('seller.products.store'), [
            'name' => 'Dress', 'category' => 'fashion', 'price' => 50000, 'stock_quantity' => 1,
            'compare_at_price' => 40000,
            'details' => ['audience' => 'aliens', 'occasion' => ['halloween']],
        ])->assertSessionHasErrors(['compare_at_price', 'details.audience', 'details.occasion.0']);

        $this->assertSame(0, Product::query()->count());
    }

    public function test_fashion_women_and_men_types_moved_to_the_for_detail(): void
    {
        $migration = require database_path('migrations/2026_12_02_000001_add_product_details_and_discounts.php');
        $migration->down();
        $dress = $this->seller->products()->create([
            'name' => 'Old Dress', 'category' => 'fashion', 'subcategory' => 'Women', 'price' => 1, 'status' => ProductStatus::Approved,
        ]);
        $migration->up();

        $dress->refresh();
        $this->assertNull($dress->subcategory);
        $this->assertSame(['audience' => ['women']], $dress->detailValues());
    }
}
