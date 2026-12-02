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
use App\Models\Campaign;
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
use Illuminate\Support\Str;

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
                ['Kitenge Wrap Dress', 'fashion', 'Dresses', 85000, null, [['S', 'Blue', 6], ['M', 'Blue', 12], ['L', 'Red', 0]]],
                ['Men\'s Linen Shirt', 'fashion', 'Tops & shirts', 55000, null, [['M', 'White', 9], ['L', 'Sky blue', 4]]],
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
                ['Matte Pink Lipstick', 'skincare', 'Lipstick', 15000, 40],
                ['Makeup Brush Set', 'skincare', 'Makeup brushes', 28000, 18],
                ['Rosehip Face Oil', 'skincare', 'Face oils & serums', 24000, 25],
                ['Eyeshadow Palette', 'skincare', 'Makeup', 32000, 12],
            ]],
            'demo.books' => ['Wandegeya Stationers', 'books-stationery', 'Wandegeya, Kampala', true, false, [
                ['Counter Book Pack of 6', 'books-stationery', 'School supplies', 21000, 75],
                ['Receipt Books Pack', 'books-stationery', 'Office supplies', 17000, 40],
                ['Branded Packaging Bags (100)', 'office-business', 'Packaging', 36000, 24],
            ]],
            // Added last: products are matched by their position in this list.
            'demo.boutique' => ['Ntinda Fashion Corner', 'fashion', 'Ntinda, Kampala', true, true, [
                ['Floral Maxi Dress', 'fashion', 'Dresses', 45000, null, [['S', 'Pink', 5], ['M', 'Pink', 8], ['L', 'Pink', 3]]],
                ['White Floral Dress', 'fashion', 'Dresses', 48000, null, [['M', 'White', 6], ['L', 'White', 4]]],
                ['Brown Leather Handbag', 'fashion', 'Bags', 120000, 7],
                ['Mitumba Denim Jeans', 'fashion', 'Trousers & skirts', 25000, null, [['30', 'Blue', 10], ['32', 'Blue', 14], ['34', 'Blue', 9]]],
                ['Cotton T-Shirt', 'fashion', 'Tops & shirts', 15000, null, [['M', 'White', 20], ['L', 'White', 15], ['L', 'Black', 12]]],
                ['Canvas Sneakers', 'fashion', 'Shoes', 35000, null, [['40', 'Red', 4], ['42', 'Red', 6]]],
                ['Men\'s Navy Suit', 'fashion', 'Suits', 350000, null, [['M', 'Navy', 3], ['L', 'Navy', 2]]],
                ['Beaded Necklace', 'fashion', 'Accessories', 18000, 30],
            ]],
        ];
    }

    /** @return array<string, string> */
    private function taglines(): array
    {
        return [
            'demo.fashion' => 'Kitenge, linen and leather made in Kampala. Same-day delivery in Nakawa and Ntinda.',
            'demo.electronics' => 'Phones, speakers and solar from Kikuubo, with a 6-month warranty on every phone.',
            'demo.farm' => 'Certified seed, feed and tools for farmers in Masaka and the central region.',
            'demo.foods' => 'Honey, shea butter and snacks from northern Uganda, packed fresh in Gulu.',
            'demo.home' => 'Bedding, stoves and furniture for the home, delivered across Jinja.',
            'demo.hardware' => 'Building supplies and power tools for builders in western Uganda.',
            'demo.beauty' => 'Skin care, makeup and natural oils, chosen for Ugandan skin.',
            'demo.books' => 'Counter books, receipt books and school supplies near Makerere.',
            'demo.boutique' => 'Dresses, suits and quality mitumba at fair prices in Ntinda.',
        ];
    }

    /**
     * Filterable details, and an original price for discounted products,
     * by product name.
     *
     * @return array<string, array{0: array<string, list<string>>, 1?: int}>
     */
    private function details(): array
    {
        return [
            'Kitenge Wrap Dress' => [['audience' => ['women'], 'fit' => ['flowy'], 'sleeve' => ['short'], 'condition' => ['new'], 'material' => ['kitenge'], 'occasion' => ['introduction', 'church', 'party'], 'feature' => ['made-in-uganda']], 100000],
            'Men\'s Linen Shirt' => [['audience' => ['men'], 'fit' => ['regular'], 'sleeve' => ['long'], 'condition' => ['new'], 'material' => ['linen'], 'occasion' => ['office', 'church', 'casual']]],
            'Leather Sandals' => [['audience' => ['unisex'], 'condition' => ['new'], 'material' => ['leather'], 'occasion' => ['casual'], 'feature' => ['made-in-uganda', 'handmade']]],
            'Woven Market Bag' => [['audience' => ['women'], 'condition' => ['new'], 'occasion' => ['casual'], 'feature' => ['made-in-uganda', 'handmade']]],
            'Floral Maxi Dress' => [['audience' => ['women'], 'fit' => ['flowy'], 'sleeve' => ['sleeveless'], 'condition' => ['new'], 'material' => ['polyester'], 'occasion' => ['party', 'church', 'casual'], 'brand' => ['Zuri Wear']], 60000],
            'White Floral Dress' => [['audience' => ['women'], 'fit' => ['fitted'], 'sleeve' => ['short'], 'condition' => ['new'], 'material' => ['cotton'], 'occasion' => ['church', 'casual'], 'brand' => ['Zuri Wear']]],
            'Brown Leather Handbag' => [['audience' => ['women'], 'condition' => ['new'], 'material' => ['leather'], 'occasion' => ['office', 'party']], 150000],
            'Mitumba Denim Jeans' => [['audience' => ['unisex'], 'fit' => ['slim'], 'condition' => ['used'], 'material' => ['denim'], 'occasion' => ['casual']]],
            'Cotton T-Shirt' => [['audience' => ['unisex'], 'fit' => ['regular'], 'sleeve' => ['short'], 'condition' => ['new'], 'material' => ['cotton'], 'occasion' => ['casual'], 'feature' => ['made-in-uganda']]],
            'Canvas Sneakers' => [['audience' => ['unisex'], 'condition' => ['used'], 'occasion' => ['casual', 'school']]],
            'Men\'s Navy Suit' => [['audience' => ['men'], 'fit' => ['tailored'], 'condition' => ['new'], 'material' => ['wool'], 'occasion' => ['wedding', 'introduction', 'office', 'graduation']], 420000],
            'Beaded Necklace' => [['audience' => ['women'], 'condition' => ['new'], 'material' => ['beads'], 'occasion' => ['introduction', 'wedding', 'party'], 'feature' => ['made-in-uganda', 'handmade']]],
            'School Uniform Set' => [['audience' => ['girls', 'boys'], 'condition' => ['new'], 'feature' => ['made-in-uganda']]],
            'Dual SIM Smartphone 128GB' => [['brand' => ['Tecno'], 'condition' => ['new']]],
            'Bluetooth Speaker' => [['brand' => ['Oraimo'], 'condition' => ['new']], 120000],
            'Rechargeable Solar Lamp' => [['brand' => ['Sun King'], 'condition' => ['new']]],
            '20000mAh Power Bank' => [['brand' => ['Oraimo'], 'condition' => ['new']]],
            'Wired Earphones' => [['condition' => ['new']]],
            'Shea Butter 500g' => [['feature' => ['made-in-uganda', 'handmade']]],
            'Pure Honey 1kg' => [['feature' => ['made-in-uganda']]],
            'Arabica Ground Coffee 250g' => [['feature' => ['made-in-uganda']]],
            'Roasted Sesame Snacks' => [['feature' => ['made-in-uganda']]],
            'Charcoal Saving Stove' => [['material' => ['metal'], 'condition' => ['new'], 'feature' => ['made-in-uganda', 'handmade']], 55000],
            'Cotton Bedsheet Set' => [['material' => ['cotton'], 'condition' => ['new']], 95000],
            'Plastic Water Drum 100L' => [['material' => ['plastic'], 'condition' => ['new']]],
            'Mahogany Coffee Table' => [['material' => ['wood'], 'condition' => ['new'], 'feature' => ['made-in-uganda', 'handmade']]],
            'Black Soap Bar' => [['feature' => ['handmade']]],
            'Cordless Drill Kit' => [['condition' => ['new']], 320000],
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

            $profile = SellerProfile::query()->firstOrCreate(['user_id' => $seller->id], [
                'business_name' => $business,
                'category' => $category,
                'location' => $location,
                'description' => "{$business} sells from {$location}. Demonstration shop.",
                'is_accepting_brokers' => $accepting,
                'broker_pricing_model' => BrokerPricingModel::Markup,
                'max_markup_percent' => '20.00',
                'is_verified' => $verified,
            ]);
            // Kept current on every run, like the products.
            $profile->update(['description' => $this->taglines()[$key] ?? $profile->description]);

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
        $this->campaigns($sellers);
        $this->requests($customers, $sellers, $brokers);
        $this->orders($customers);
    }

    /**
     * Seasonal campaigns: three running now, one waiting for review. Dates
     * are relative to today so the demo always has something live.
     *
     * @param  array<string, User>  $sellers
     */
    private function campaigns(array $sellers): void
    {
        $admin = User::query()->where('role', UserRole::Superadmin)->first();
        $campaigns = [
            ['demo.fashion', 'Christmas outfits for the whole family', 'christmas', 'Kitenge, linen and leather for church, visits and parties. Delivery within Kampala in two days.',
                -1, 24, ProductStatus::Approved, ['Kitenge Wrap Dress', 'Men\'s Linen Shirt', 'Leather Sandals', 'Woven Market Bag']],
            ['demo.boutique', 'End of year sale', 'clearance', 'Dresses, suits and bags at lower prices until the end of the year.',
                0, 29, ProductStatus::Approved, ['Floral Maxi Dress', 'Brown Leather Handbag', 'Men\'s Navy Suit', 'Beaded Necklace']],
            ['demo.home', 'Christmas at home', 'christmas', 'Get the house ready for visitors: bedding, cooking and decor.',
                -2, 22, ProductStatus::Approved, ['Charcoal Saving Stove', 'Cotton Bedsheet Set', 'Mahogany Coffee Table']],
            ['demo.electronics', 'Back to school tech', 'back-to-school', 'Lamps and power banks for evening study.',
                55, 14, ProductStatus::PendingReview, ['Rechargeable Solar Lamp', '20000mAh Power Bank']],
        ];

        foreach ($campaigns as [$shop, $title, $occasion, $description, $startIn, $days, $status, $products]) {
            $seller = $sellers[$shop];
            $campaign = Campaign::query()->firstOrNew(['seller_id' => $seller->id, 'title' => $title]);
            $campaign->fill([
                'occasion' => $occasion,
                'description' => $description,
                'starts_on' => today()->addDays($startIn)->toDateString(),
                'ends_on' => today()->addDays($startIn + $days)->toDateString(),
            ]);
            $campaign->seller_id = $seller->id;
            $campaign->status = $status;
            $campaign->reviewed_by = $status === ProductStatus::Approved ? $admin?->id : null;
            $campaign->reviewed_at = $status === ProductStatus::Approved ? now() : null;
            $campaign->save();
            $campaign->products()->sync(
                Product::query()->where('seller_id', $seller->id)->whereIn('name', $products)->pluck('id'),
            );
        }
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
        // Found by shop and name, never by position: adding a product to a list
        // must not turn an existing one into it.
        $slug = Product::query()->where('slug', "demo-{$number}")->exists()
            ? 'demo-'.Str::slug($name)
            : "demo-{$number}";
        $product = $seller->products()->where('name', $name)->oldest('id')->first() ?? $seller->products()->create([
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

        // Kept in step with the lists above on every run.
        [$details, $was] = ($this->details()[$name] ?? []) + [[], null];
        $product->update(['subcategory' => $subcategory, 'compare_at_price' => $was]);
        $product->details()->delete();

        foreach ($details as $detail => $values) {
            foreach ($values as $value) {
                $product->details()->create(['name' => $detail, 'value' => $value]);
            }
        }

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
