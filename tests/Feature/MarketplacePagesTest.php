<?php

namespace Tests\Feature;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MarketplacePagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_category_pages_render_the_requested_category(): void
    {
        $this->get(route('categories.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/category')
                ->where('categoryId', 'skincare'));

        $this->get(route('categories.show', 'groceries'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/category')
                ->where('categoryId', 'groceries'));
    }

    public function test_unknown_category_returns_not_found(): void
    {
        $this->get('/category/not-a-category')->assertNotFound();
    }

    public function test_supplier_and_product_request_pages_render(): void
    {
        $this->get(route('suppliers.index'))
            ->assertInertia(fn (Assert $page) => $page->component('marketplace/suppliers'));

        $this->get(route('requests.index'))
            ->assertInertia(fn (Assert $page) => $page->component('marketplace/requests'));
    }

    public function test_all_products_page_renders(): void
    {
        $this->get(route('catalog.index'))
            ->assertInertia(fn (Assert $page) => $page->component('marketplace/products'));
    }

    public function test_missing_products_suppliers_and_requests_are_not_found(): void
    {
        // These ids used to show built-in sample pages.
        $this->get(route('catalog.product.show', 1))->assertNotFound();
        $this->get(route('suppliers.show', 5))->assertNotFound();
        $this->get(route('requests.show', 1))->assertNotFound();
    }

    public function test_unknown_supplier_and_request_details_return_not_found(): void
    {
        $this->get('/suppliers/99')->assertNotFound();
        $this->get('/requests/99')->assertNotFound();
    }

    public function test_approved_products_and_accepting_suppliers_render_from_database(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $broker = User::factory()->create(['role' => UserRole::Broker, 'name' => 'Kampala Broker']);

        SellerProfile::query()->create([
            'user_id' => $seller->id,
            'business_name' => 'Nile Valley Goods',
            'is_accepting_brokers' => true,
            'broker_pricing_model' => BrokerPricingModel::Both,
            'default_commission_rate' => 10,
            'max_markup_percent' => 15,
            'is_verified' => true,
        ]);

        $product = $seller->products()->create([
            'name' => 'Live Shea Butter',
            'price' => '45000.00',
            'status' => ProductStatus::Approved,
        ]);

        $application = BrokerApplication::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $seller->id,
            'status' => BrokerApplicationStatus::Approved,
            'pricing_model' => BrokerPricingModel::Both,
            'commission_rate' => '10.00',
            'max_markup_percent' => '15.00',
        ]);

        BrokerListing::query()->create([
            'broker_id' => $broker->id,
            'seller_id' => $seller->id,
            'product_id' => $product->id,
            'broker_application_id' => $application->id,
            'markup_percent' => '10.00',
            'listing_price' => '49500.00',
            'status' => BrokerListingStatus::Active,
        ]);

        $this->get(route('catalog.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/products')
                // One product, two traders: each has its own card.
                ->has('products.data', 2)
                ->where('products.data.0.name', 'Live Shea Butter')
                ->where('products.total', 2));

        $this->get(route('catalog.product.show', $product->id))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/product-detail')
                ->where('product.name', 'Live Shea Butter')
                ->has('product.options.0.offers', 1));

        $this->get(route('suppliers.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/suppliers')
                ->has('shops.data', 1)
                ->where('shops.data.0.name', 'Nile Valley Goods'));

        $this->get(route('suppliers.show', $seller->id))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/supplier-detail')
                ->where('shop.name', 'Nile Valley Goods'));
    }

    public function test_the_product_page_sends_only_real_short_text_and_measurements(): void
    {
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        SellerProfile::query()->create(['user_id' => $seller->id, 'business_name' => 'Nile Valley Goods']);

        $plain = $seller->products()->create(['name' => 'Plain Bowl', 'price' => '10000.00', 'status' => ProductStatus::Approved]);
        $measured = $seller->products()->create(['name' => 'Measured Bowl', 'price' => '12000.00', 'status' => ProductStatus::Approved, 'short_description' => 'Hand-glazed, dishwasher safe.']);
        $measured->forceFill(['weight_kg' => '1.250', 'length_cm' => '20.0', 'width_cm' => '20.0', 'height_cm' => '8.5'])->save();

        // Nothing is invented: no short text, no measurements, no discount and no rating.
        $this->get(route('catalog.product.show', $plain->id))->assertInertia(fn (Assert $page) => $page
            ->where('product.shortDescription', null)
            ->where('product.specifications', [])
            ->where('product.compareAtPrice', null)
            ->where('product.rating', null)
            ->where('product.reviewCount', 0));

        $this->get(route('catalog.product.show', $measured->id))->assertInertia(fn (Assert $page) => $page
            ->where('product.shortDescription', 'Hand-glazed, dishwasher safe.')
            ->where('product.specifications', [
                ['label' => 'Weight', 'value' => '1.25 kg'],
                ['label' => 'Size (L × W × H)', 'value' => '20 × 20 × 8.5 cm'],
            ]));
    }

    public function test_the_request_box_signs_guests_in_then_opens_the_form_filled_in(): void
    {
        $this->get(route('requests.create', ['title' => 'Kitenge fabric']))->assertRedirect(route('login'));

        $this->actingAs(User::factory()->create())
            ->get(route('requests.create', ['title' => '  Kitenge fabric ']))
            ->assertRedirect(route('requests.index', ['new' => 1, 'title' => 'Kitenge fabric']));

        $this->get(route('requests.index', ['new' => 1, 'title' => 'Kitenge fabric']))
            ->assertInertia(fn (Assert $page) => $page
                ->where('draft.open', true)
                ->where('draft.title', 'Kitenge fabric'));
    }
}
