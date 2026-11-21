<?php

namespace App\Support;

final class FeaturedProducts
{
    /**
     * @return list<array{
     *     slug: string,
     *     name: string,
     *     category: string,
     *     price: int,
     *     rating: float,
     *     reviews: int,
     *     image: string,
     *     icon: string,
     *     description: string,
     *     seller: string
     * }>
     */
    public static function all(): array
    {
        return [
            [
                'slug' => 'elair-signature-eau-de-parfum',
                'name' => 'Élair Signature Eau de Parfum 100ml',
                'category' => 'Beauty & care',
                'price' => 320000,
                'rating' => 5.0,
                'reviews' => 1500,
                'image' => 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=900&h=900&fit=crop',
                'icon' => '🧴',
                'description' => 'A refined signature scent presented in a classic glass bottle. Explore this featured ShopMate pick.',
                'seller' => 'Élair Parfumerie',
            ],
            [
                'slug' => 'modern-l-shaped-sectional-sofa',
                'name' => 'Modern L-Shaped Sectional Sofa',
                'category' => 'Home & living',
                'price' => 7900000,
                'rating' => 4.7,
                'reviews' => 2600,
                'image' => 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=900&h=900&fit=crop',
                'icon' => '🛋️',
                'description' => 'A spacious, modern sectional designed to make a comfortable centerpiece for your living room.',
                'seller' => 'ShopMate home collection',
            ],
            [
                'slug' => 'amber-silk-signature-scent',
                'name' => 'Amber Silk Signature Scent',
                'category' => 'Beauty & care',
                'price' => 799000,
                'rating' => 4.6,
                'reviews' => 2300,
                'image' => 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=900&h=900&fit=crop',
                'icon' => '🧴',
                'description' => 'A warm, elegant fragrance for everyday wear and special occasions.',
                'seller' => 'Élair Parfumerie',
            ],
            [
                'slug' => 'chefmate-12-piece-cookware',
                'name' => 'ChefMate 12-Piece Premium Cookware',
                'category' => 'Home & living',
                'price' => 1580000,
                'rating' => 4.7,
                'reviews' => 1800,
                'image' => 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=900&h=900&fit=crop',
                'icon' => '🍳',
                'description' => 'A versatile cookware set for everyday meal preparation at home.',
                'seller' => 'ShopMate home collection',
            ],
            [
                'slug' => 'maxicook-oven-pro-50l',
                'name' => 'MaxiCook Oven Pro 50L Digital',
                'category' => 'Electronics',
                'price' => 2350000,
                'rating' => 4.6,
                'reviews' => 2800,
                'image' => 'https://images.unsplash.com/photo-1574269909862-7e1d70bb8078?w=900&h=900&fit=crop',
                'icon' => '🍲',
                'description' => 'A digital countertop oven with a roomy 50-litre capacity for home cooking.',
                'seller' => 'ShopMate kitchen collection',
            ],
            [
                'slug' => 'toastmate-classic-2-slice-toaster',
                'name' => 'ToastMate Classic 2-Slice Toaster',
                'category' => 'Electronics',
                'price' => 399000,
                'rating' => 4.8,
                'reviews' => 918,
                'image' => 'https://images.unsplash.com/photo-1585659722983-3a675dabf23d?w=900&h=900&fit=crop',
                'icon' => '🍞',
                'description' => 'A compact two-slice toaster with simple controls for quick breakfasts.',
                'seller' => 'ShopMate kitchen collection',
            ],
        ];
    }
}
