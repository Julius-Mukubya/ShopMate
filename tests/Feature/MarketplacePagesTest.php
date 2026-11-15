<?php

namespace Tests\Feature;

use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MarketplacePagesTest extends TestCase
{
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
}
