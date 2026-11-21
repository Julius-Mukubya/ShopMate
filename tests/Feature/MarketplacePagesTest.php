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

    public function test_product_supplier_and_request_details_render(): void
    {
        $this->get(route('catalog.product.show', 1))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/product-detail')
                ->where('productId', 1));

        $this->get(route('suppliers.show', 5))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/supplier-detail')
                ->where('supplierId', 5));

        $this->get(route('requests.show', 1))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/request-detail')
                ->where('requestId', 1));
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
                ->has('dbProducts', 1)
                ->where('dbProducts.0.name', 'Live Shea Butter'));

        $this->get(route('catalog.product.show', $product->id))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/product-detail')
                ->where('dbProduct.name', 'Live Shea Butter')
                ->has('dbProduct.offers', 2));

        $this->get(route('suppliers.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/suppliers')
                ->has('dbSuppliers', 1)
                ->where('dbSuppliers.0.name', 'Nile Valley Goods'));

        $this->get(route('suppliers.show', $seller->id))
            ->assertInertia(fn (Assert $page) => $page
                ->component('marketplace/supplier-detail')
                ->where('dbSupplier.name', 'Nile Valley Goods'));
    }
}
