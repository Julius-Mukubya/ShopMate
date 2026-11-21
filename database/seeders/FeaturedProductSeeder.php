<?php

namespace Database\Seeders;

use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Support\FeaturedProducts;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class FeaturedProductSeeder extends Seeder
{
    public function run(): void
    {
        $categoryMap = [
            'Beauty & care' => 'skincare',
            'Home & living' => 'home-living',
            'Electronics' => 'gadget',
            'Groceries' => 'groceries',
            'Baby & kids' => 'baby-kids',
            'Hobbies' => 'hobbies',
            'Pet supplies' => 'pet-supplies',
            'Fashion' => 'fashion',
        ];

        $seller = User::query()->firstOrCreate(
            ['email' => 'supplier@shopmate.ug'],
            [
                'name' => 'ShopMate Verified Supplier',
                'password' => Hash::make('password'),
                'role' => UserRole::Seller,
                'email_verified_at' => now(),
            ],
        );

        SellerProfile::query()->firstOrCreate(
            ['user_id' => $seller->id],
            [
                'business_name' => 'ShopMate Official Suppliers',
                'category' => 'skincare',
                'location' => 'Kampala, Uganda',
                'description' => 'Official verified supplier storefront on ShopMate.',
                'is_accepting_brokers' => true,
                'broker_pricing_model' => BrokerPricingModel::Both,
                'default_commission_rate' => '15.00',
                'max_markup_percent' => '20.00',
                'min_order_value' => '100000.00',
                'is_verified' => true,
            ],
        );

        foreach (FeaturedProducts::all() as $item) {
            $existing = Product::query()->where('slug', $item['slug'])->first();
            if ($existing !== null) {
                continue;
            }

            $seller->products()->create([
                'name' => $item['name'],
                'category' => $categoryMap[$item['category']] ?? 'general',
                'slug' => $item['slug'],
                'description' => $item['description'],
                'price' => number_format((float) $item['price'], 2, '.', ''),
                'status' => ProductStatus::Approved,
            ]);
        }
    }
}
