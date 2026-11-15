<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class MarketplacePagesController extends Controller
{
    private const CATEGORY_IDS = [
        'skincare',
        'home-living',
        'gadget',
        'groceries',
        'baby-kids',
        'hobbies',
        'pet-supplies',
        'fashion',
    ];

    public function categoryIndex(): Response
    {
        return $this->renderCategory('skincare');
    }

    public function category(string $category): Response
    {
        abort_unless(in_array($category, self::CATEGORY_IDS, true), 404);

        return $this->renderCategory($category);
    }

    public function suppliers(): Response
    {
        return Inertia::render('marketplace/suppliers');
    }

    public function supplierDetail(int $supplierId): Response
    {
        abort_unless($supplierId >= 1 && $supplierId <= 6, 404);

        return Inertia::render('marketplace/supplier-detail', [
            'supplierId' => $supplierId,
        ]);
    }

    public function products(): Response
    {
        return Inertia::render('marketplace/products');
    }

    public function requests(): Response
    {
        return Inertia::render('marketplace/requests');
    }

    public function requestDetail(int $requestId): Response
    {
        abort_unless($requestId >= 1 && $requestId <= 4, 404);

        return Inertia::render('marketplace/request-detail', [
            'requestId' => $requestId,
        ]);
    }

    public function productDetail(int $productId): Response
    {
        return Inertia::render('marketplace/product-detail', [
            'productId' => $productId,
        ]);
    }

    private function renderCategory(string $category): Response
    {
        return Inertia::render('marketplace/category', [
            'categoryId' => $category,
        ]);
    }
}
