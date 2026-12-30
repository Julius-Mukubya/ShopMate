<?php

namespace Database\Seeders;

use App\Enums\BrokerPricingModel;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Support\FeaturedProducts;
use Database\Seeders\Concerns\GivesDemoPhone;
use Database\Seeders\Support\DemoPhoto;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class FeaturedProductSeeder extends Seeder
{
    use GivesDemoPhone;

    public function run(): void
    {
        // Demo accounts use a published password, so never create them live.
        if (app()->isProduction()) {
            $this->command?->warn('Demo supplier and products are not seeded in production.');

            return;
        }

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
                'name' => 'Aire Verified Supplier',
                'password' => Hash::make('password'),
                'role' => UserRole::Seller,
                'email_verified_at' => now(),
            ],
        );
        $this->givePhone($seller);

        SellerProfile::query()->firstOrCreate(
            ['user_id' => $seller->id],
            [
                'business_name' => 'Aire Official Suppliers',
                'category' => 'skincare',
                'location' => 'Kampala, Uganda',
                'description' => 'Official verified supplier storefront on Aire.',
                'is_accepting_brokers' => true,
                'broker_pricing_model' => BrokerPricingModel::Markup,
                'max_markup_percent' => '20.00',
                'min_order_value' => '100000.00',
                'is_verified' => true,
            ],
        );

        foreach (FeaturedProducts::all() as $item) {
            $existing = Product::query()->where('slug', $item['slug'])->first();
            if ($existing !== null) {
                DemoPhoto::attach($existing);

                continue;
            }

            $product = $seller->products()->create([
                'name' => $item['name'],
                'category' => $categoryMap[$item['category']] ?? 'general',
                'slug' => $item['slug'],
                'description' => $item['description'],
                'price' => number_format((float) $item['price'], 2, '.', ''),
                'stock_quantity' => 12,
                'status' => ProductStatus::Approved,
            ]);

            DemoPhoto::attach($product);
        }
    }
}
