<?php

namespace Database\Seeders;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerListingStatus;
use App\Enums\BrokerPricingModel;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\RequestOffer;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Services\BrokerPricingService;
use Database\Seeders\Support\DemoPhoto;
use Illuminate\Database\Seeder;

/**
 * Development data only. Safe to run repeatedly.
 */
class DemoMarketplaceSeeder extends Seeder
{
    /**
     * Shops, each with products as
     * [name, category, subcategory, price, stock, options].
     *
     * @return array<string, array{0: string, 1: string, 2: string, 3: bool, 4: bool, 5: list<array<int, mixed>>}>
     */
    private function shops(): array
    {
        return [
            'demo.fashion' => ['Nakawa Style House', 'fashion', 'Nakawa, Kampala', true, true, [
                ['Kitenge Wrap Dress', 'fashion', 'Women', 85000, null, [['S', 'Blue', 6], ['M', 'Blue', 12], ['L', 'Red', 0]]],
                ['Men\'s Linen Shirt', 'fashion', 'Men', 55000, null, [['M', 'White', 9], ['L', 'Sky blue', 4]]],
                ['Leather Sandals', 'fashion', 'Shoes', 48000, null, [['40', 'Brown', 7], ['42', 'Brown', 3], ['44', 'Black', 5]]],
                ['Woven Market Bag', 'fashion', 'Bags', 32000, 25],
                ['School Uniform Set', 'baby-kids', 'Kids clothing', 42000, 40],
            ]],
            'demo.electronics' => ['Kikuubo Electronics', 'gadget', 'Kikuubo, Kampala', true, true, [
                ['Dual SIM Smartphone 128GB', 'gadget', 'Phones', 650000, 14],
                ['Bluetooth Speaker', 'gadget', 'Audio', 95000, 3],
                ['Rechargeable Solar Lamp', 'gadget', 'Appliances', 38000, 60],
                ['20000mAh Power Bank', 'gadget', 'Accessories', 75000, 22],
                ['Wired Earphones', 'gadget', 'Audio', 12000, 0],
            ]],
            'demo.farm' => ['Masaka Farm Supplies', 'agri-farm', 'Masaka', true, true, [
                ['Hybrid Maize Seed 2kg', 'agri-farm', 'Seeds', 24000, 120],
                ['Hand Hoe', 'agri-farm', 'Farm tools', 18000, 80],
                ['Layers Mash 50kg', 'agri-farm', 'Animal feed', 135000, 30],
                ['Knapsack Sprayer 16L', 'agri-farm', 'Farm tools', 110000, 5],
            ]],
            'demo.foods' => ['Gulu Fresh Foods', 'groceries', 'Gulu', false, true, [
                ['Shea Butter 500g', 'groceries', 'Household', 22000, 45],
                ['Pure Honey 1kg', 'groceries', 'Food staples', 28000, 18],
                ['Roasted Sesame Snacks', 'groceries', 'Snacks', 6000, 200],
                ['Arabica Ground Coffee 250g', 'groceries', 'Drinks', 19000, 35],
            ]],
            'demo.home' => ['Jinja Home Centre', 'home-living', 'Jinja', true, false, [
                ['Charcoal Saving Stove', 'home-living', 'Kitchen', 45000, 16],
                ['Cotton Bedsheet Set', 'home-living', 'Bedding', 78000, null, [['Double', 'White', 8], ['King', 'Blue', 2]]],
                ['Plastic Water Drum 100L', 'home-living', 'Kitchen', 52000, 27],
                ['Mahogany Coffee Table', 'home-living', 'Furniture', 320000, 4],
            ]],
            'demo.hardware' => ['Mbarara Hardware Hub', 'tools-hardware', 'Mbarara', false, true, [
                ['Claw Hammer', 'tools-hardware', 'Hand tools', 15000, 55],
                ['Cordless Drill Kit', 'tools-hardware', 'Power tools', 285000, 6],
                ['Wheelbarrow', 'tools-hardware', 'Building supplies', 165000, 11],
                ['Boda Boda Brake Pads', 'automotive', 'Motorcycle parts', 14000, 90],
            ]],
            'demo.beauty' => ['Entebbe Glow Studio', 'skincare', 'Entebbe', false, false, [
                ['Aloe Vera Body Lotion', 'skincare', 'Skin care', 18000, 33],
                ['Black Soap Bar', 'skincare', 'Skin care', 7000, 150],
                ['Hair Growth Oil', 'skincare', 'Hair care', 16000, 2],
            ]],
            'demo.books' => ['Wandegeya Stationers', 'books-stationery', 'Wandegeya, Kampala', true, false, [
                ['Counter Book Pack of 6', 'books-stationery', 'School supplies', 21000, 75],
                ['Receipt Books Pack', 'books-stationery', 'Office supplies', 17000, 40],
                ['Branded Packaging Bags (100)', 'office-business', 'Packaging', 36000, 24],
            ]],
        ];
    }

    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command?->warn('Demo data is not seeded in production.');

            return;
        }

        $customers = [
            $this->user('customer@shopmate.ug', 'ShopMate Customer', UserRole::Customer),
            $this->user('demo.amina@shopmate.ug', 'Amina Nakato', UserRole::Customer),
            $this->user('demo.okello@shopmate.ug', 'David Okello', UserRole::Customer),
        ];

        $sellers = [];
        $number = 0;

        foreach ($this->shops() as $key => [$business, $category, $location, $verified, $accepting, $products]) {
            $seller = $this->user("{$key}@shopmate.ug", $business, UserRole::Seller);
            $sellers[$key] = $seller;

            SellerProfile::query()->firstOrCreate(['user_id' => $seller->id], [
                'business_name' => $business,
                'category' => $category,
                'location' => $location,
                'description' => "{$business} sells from {$location}. Demonstration shop.",
                'is_accepting_brokers' => $accepting,
                'broker_pricing_model' => BrokerPricingModel::Markup,
                'max_markup_percent' => '20.00',
                'is_verified' => $verified,
            ]);

            foreach ($products as $row) {
                $this->product($seller, ++$number, ...$row);
            }
        }

        // One submission waiting for review, for the operations workspace.
        $this->product($sellers['demo.home'], 900, 'Handwoven Floor Mat', 'home-living', 'Decor', 60000, 10, [], ProductStatus::PendingReview);

        $brokers = [
            $this->user('broker@shopmate.ug', 'ShopMate Broker', UserRole::Broker),
            $this->user('demo.broker@shopmate.ug', 'Sarah\'s Online Deals', UserRole::Broker),
        ];

        // A trader who both sells and brokers from one account.
        $hybrid = $this->user('demo.hybrid@shopmate.ug', 'Peter Traders', UserRole::Seller);
        $hybrid->forceFill(['can_broker' => true])->save();
        SellerProfile::query()->firstOrCreate(['user_id' => $hybrid->id], [
            'business_name' => 'Peter Traders',
            'category' => 'hobbies',
            'location' => 'Mukono',
            'description' => 'Sells own products and resells for others. Demonstration shop.',
        ]);
        $this->product($hybrid, 901, 'Acoustic Guitar', 'hobbies', 'Music', 240000, 3);
        $brokers[] = $hybrid;

        $pairs = [
            [$brokers[0], $sellers['demo.fashion'], 12], [$brokers[0], $sellers['demo.electronics'], 8],
            [$brokers[1], $sellers['demo.electronics'], 10], [$brokers[1], $sellers['demo.farm'], 15],
            [$hybrid, $sellers['demo.foods'], 10],
        ];

        foreach ($pairs as [$broker, $seller, $markup]) {
            $this->partnership($broker, $seller, $markup);
        }

        BrokerApplication::query()->firstOrCreate(
            ['broker_id' => $brokers[1]->id, 'seller_id' => $sellers['demo.fashion']->id],
            ['status' => BrokerApplicationStatus::Pending, 'pitch_note' => 'I sell fashion on WhatsApp to offices in town.'],
        );

        $this->reviews($customers);
        $this->requests($customers, $sellers, $brokers);
        $this->orders($customers);
    }

    private function user(string $email, string $name, UserRole $role): User
    {
        $user = User::query()->firstOrCreate(['email' => $email], [
            'name' => $name,
            'password' => 'password',
        ]);

        if ($user->wasRecentlyCreated) {
            $user->forceFill(['role' => $role, 'email_verified_at' => now()])->save();
        }

        return $user;
    }

    /** @param list<array{0: string, 1: string, 2: int}> $options */
    private function product(
        User $seller,
        int $number,
        string $name,
        string $category,
        string $subcategory,
        int $price,
        ?int $stock,
        array $options = [],
        ProductStatus $status = ProductStatus::Approved,
    ): void {
        $slug = "demo-{$number}";
        $product = Product::query()->where('slug', $slug)->first() ?? $seller->products()->create([
            'name' => $name,
            'slug' => $slug,
            'category' => $category,
            'subcategory' => $subcategory,
            'description' => "{$name}. Demonstration listing for development and testing.",
            'price' => $price,
            'stock_quantity' => $options === [] ? $stock : null,
            'min_order_quantity' => $name === 'Roasted Sesame Snacks' ? 5 : 1,
            'status' => $status,
        ]);

        if ($product->wasRecentlyCreated) {
            foreach ($options as [$size, $color, $quantity]) {
                $product->variants()->create(['size' => $size, 'color' => $color, 'stock_quantity' => $quantity]);
            }
        }

        DemoPhoto::attach($product, $number % 4 === 0 ? 3 : 1);
    }

    private function partnership(User $broker, User $seller, int $markup): void
    {
        $application = BrokerApplication::query()->firstOrCreate(
            ['broker_id' => $broker->id, 'seller_id' => $seller->id],
            [
                'status' => BrokerApplicationStatus::Approved,
                'pricing_model' => BrokerPricingModel::Markup,
                'max_markup_percent' => '20.00',
                'reviewed_by' => $seller->id,
                'reviewed_at' => now(),
            ],
        );
        $pricing = app(BrokerPricingService::class);

        foreach ($seller->products()->published()->limit(2)->get() as $product) {
            BrokerListing::query()->firstOrCreate(
                ['broker_id' => $broker->id, 'product_id' => $product->id],
                [
                    'seller_id' => $seller->id,
                    'broker_application_id' => $application->id,
                    'markup_percent' => $markup,
                    'listing_price' => $pricing->calculateListingPrice($product->price, $markup),
                    'status' => BrokerListingStatus::Active,
                ],
            );
        }
    }

    /** @param list<User> $customers */
    private function reviews(array $customers): void
    {
        $comments = [5 => 'Exactly as described. Delivery was quick.', 4 => 'Good quality for the price.', 3 => 'It is fine, packaging could be better.'];
        $products = Product::query()->published()->where('slug', 'like', 'demo-%')->orderBy('id')->get();

        foreach ($products as $index => $product) {
            // Every third product is left unreviewed on purpose.
            if ($index % 3 === 2) {
                continue;
            }

            foreach (array_slice($customers, 0, 1 + $index % 3) as $offset => $customer) {
                $rating = 5 - (($index + $offset) % 3);
                ProductReview::query()->firstOrCreate(
                    ['product_id' => $product->id, 'user_id' => $customer->id],
                    ['rating' => $rating, 'comment' => $comments[$rating]],
                );
            }
        }
    }

    /**
     * @param  list<User>  $customers
     * @param  array<string, User>  $sellers
     * @param  list<User>  $brokers
     */
    private function requests(array $customers, array $sellers, array $brokers): void
    {
        $rows = [
            ['100 school uniforms for a primary school', 'baby-kids', 100, 30000, 42000, 'demo.fashion'],
            ['Solar lamps for a village project', 'gadget', 50, 25000, 40000, 'demo.electronics'],
            ['Maize seed for the coming season', 'agri-farm', 40, 18000, 25000, 'demo.farm'],
            ['Office chairs, good condition', 'office-business', 12, 90000, 150000, null],
            ['Honey for a shop in Arua', 'groceries', 30, 20000, 28000, 'demo.foods'],
            ['Building tools for a new site', 'tools-hardware', 20, 15000, 200000, null],
        ];

        foreach ($rows as $index => [$title, $category, $quantity, $min, $max, $offerFrom]) {
            $request = SourcingRequest::query()->firstOrCreate(
                ['title' => $title, 'buyer_id' => $customers[$index % count($customers)]->id],
                [
                    'category' => $category,
                    'quantity' => $quantity,
                    'budget_min' => $min,
                    'budget_max' => $max,
                    'description' => 'Demonstration request.',
                    'status' => $offerFrom === null ? 'open' : 'offers_received',
                ],
            );

            if ($offerFrom === null) {
                continue;
            }

            foreach ([[$sellers[$offerFrom], 'seller', $max], [$brokers[$index % count($brokers)], 'broker', $max + 2000]] as [$user, $type, $price]) {
                RequestOffer::query()->firstOrCreate(
                    ['sourcing_request_id' => $request->id, 'user_id' => $user->id],
                    ['offerer_type' => $type, 'unit_price' => $price, 'delivery_estimate' => '2-3 days', 'status' => 'pending'],
                );
            }
        }
    }

    /**
     * Made-up orders so dashboards have something to show. No money moved.
     *
     * @param  list<User>  $customers
     */
    private function orders(array $customers): void
    {
        $pricing = app(BrokerPricingService::class);
        $states = [
            [OrderStatus::Processing, PaymentStatus::Successful],
            [OrderStatus::Shipped, PaymentStatus::Successful],
            [OrderStatus::Delivered, PaymentStatus::Successful],
            [OrderStatus::PendingPayment, PaymentStatus::Pending],
        ];
        $products = Product::query()->published()->where('slug', 'like', 'demo-%')->doesntHave('variants')->orderBy('id')->limit(12)->get();

        foreach ($products as $index => $product) {
            [$status, $payment] = $states[$index % count($states)];
            $listing = $index % 2 === 0 ? $product->brokerListings()->first() : null;
            $quantity = max($product->min_order_quantity, 1 + $index % 2);
            $split = $pricing->calculateOrderSplit($product, $listing, $quantity);

            Order::query()->firstOrCreate(['order_number' => sprintf('SM-DEMO%04d', $index + 1)], [
                'tx_ref' => 'demo-tx-'.($index + 1),
                'buyer_id' => $customers[$index % count($customers)]->id,
                'seller_id' => $product->seller_id,
                'broker_id' => $listing?->broker_id,
                'broker_listing_id' => $listing?->id,
                'product_id' => $product->id,
                'product_name' => $product->name,
                'quantity' => $quantity,
                ...$split,
                'currency' => 'UGX',
                'shipping_address' => 'Demo Road, Plot '.($index + 1),
                'shipping_city' => 'Kampala',
                'shipping_phone' => '+256 700 000000',
                'status' => $status,
                'payment_status' => $payment,
                'paid_at' => $payment === PaymentStatus::Successful ? now()->subDays($index) : null,
            ]);
        }
    }
}
