<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductCatalogPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_homepage_exposes_featured_products(): void
    {
        $this->get(route('home'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('home')
                ->has('products', 6)
                ->where('products.0.slug', 'elair-signature-eau-de-parfum'));
    }

    public function test_homepage_can_search_and_filter_featured_products(): void
    {
        $this->get(route('home', ['search' => 'amber']))
            ->assertInertia(fn (Assert $page) => $page
                ->has('products', 1)
                ->where('products.0.slug', 'amber-silk-signature-scent')
                ->where('searchQuery', 'amber'));

        $this->get(route('home', ['category' => 'gadget']))
            ->assertInertia(fn (Assert $page) => $page
                ->has('products', 2)
                ->where('products.0.slug', 'maxicook-oven-pro-50l'));
    }

    public function test_featured_product_has_a_detail_page(): void
    {
        $this->get(route('products.show', 'elair-signature-eau-de-parfum'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('product/show')
                ->where('product.name', 'Élair Signature Eau de Parfum 100ml')
                ->where('product.price', 320000)
                ->has('relatedProducts', 3));
    }

    public function test_added_featured_products_have_detail_pages(): void
    {
        foreach (['amber-silk-signature-scent', 'toastmate-classic-2-slice-toaster'] as $slug) {
            $this->get(route('products.show', $slug))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('product/show')
                    ->where('product.slug', $slug));
        }
    }

    public function test_unknown_product_slugs_return_not_found(): void
    {
        $this->get(route('products.show', 'not-a-real-product'))
            ->assertNotFound();
    }
}
