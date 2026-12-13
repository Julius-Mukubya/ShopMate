<?php

use App\Support\Marketplace\RotatingOfferRanking;

return [

    /*
     * The marketplace taxonomy. Keys are stored on products; changing a key
     * needs a data migration.
     */
    'categories' => [
        'skincare' => ['name' => 'Beauty & Care', 'subcategories' => ['Lipstick', 'Foundation & powder', 'Makeup brushes', 'Makeup', 'Face oils & serums', 'Skin care', 'Body lotion & oils', 'Hair care', 'Wigs & braids', 'Perfumes', 'Nail care'], 'details' => ['brand', 'audience', 'feature']],
        'home-living' => ['name' => 'Home & Living', 'subcategories' => ['Furniture', 'Kitchen', 'Cookware', 'Bedding', 'Decor', 'Lighting', 'Cleaning & laundry', 'Storage'], 'details' => ['material', 'condition', 'brand', 'feature']],
        'gadget' => ['name' => 'Electronics', 'subcategories' => ['Phones', 'Laptops & computers', 'TVs', 'Audio', 'Appliances', 'Solar & power', 'Accessories'], 'details' => ['brand', 'condition']],
        'groceries' => ['name' => 'Groceries', 'subcategories' => ['Food staples', 'Cooking oil', 'Spices & sauces', 'Fresh produce', 'Drinks', 'Snacks', 'Household'], 'details' => ['brand', 'feature']],
        'baby-kids' => ['name' => 'Baby & Kids', 'subcategories' => ['Baby care', 'Diapers', 'Feeding', 'Baby clothing', 'Kids clothing', 'Toys', 'School'], 'details' => ['audience', 'condition', 'brand', 'feature']],
        'hobbies' => ['name' => 'Hobbies', 'subcategories' => ['Crafts', 'Music', 'Games', 'Gardening'], 'details' => ['condition', 'brand', 'feature']],
        'pet-supplies' => ['name' => 'Pet Supplies', 'subcategories' => ['Pet food', 'Pet care', 'Pet toys'], 'details' => ['brand']],
        'fashion' => ['name' => 'Fashion', 'subcategories' => ['Dresses', 'Tops & shirts', 'Trousers & skirts', 'Traditional wear', 'Suits', 'Shoes', 'Bags', 'Accessories'], 'details' => ['audience', 'condition', 'fit', 'sleeve', 'material', 'occasion', 'brand', 'feature']],
        'sports-fitness' => ['name' => 'Sports & Fitness', 'subcategories' => ['Fitness', 'Team sports', 'Outdoor'], 'details' => ['audience', 'condition', 'brand']],
        'automotive' => ['name' => 'Automotive', 'subcategories' => ['Car parts', 'Motorcycle parts', 'Car care'], 'details' => ['brand', 'condition']],
        'books-stationery' => ['name' => 'Books & Stationery', 'subcategories' => ['Books', 'Office supplies', 'School supplies'], 'details' => ['condition', 'brand']],
        'health-wellness' => ['name' => 'Health & Wellness', 'subcategories' => ['Supplements', 'Personal care', 'Medical supplies'], 'details' => ['brand', 'feature']],
        'tools-hardware' => ['name' => 'Tools & Hardware', 'subcategories' => ['Hand tools', 'Power tools', 'Building supplies'], 'details' => ['brand', 'condition']],
        'agri-farm' => ['name' => 'Agri & Farm', 'subcategories' => ['Seeds', 'Farm tools', 'Animal feed'], 'details' => ['brand', 'condition']],
        'jewelry-watches' => ['name' => 'Jewelry & Watches', 'subcategories' => ['Jewelry', 'Watches'], 'details' => ['audience', 'material', 'occasion', 'brand', 'feature']],
        'office-business' => ['name' => 'Office & Business', 'subcategories' => ['Office furniture', 'Packaging', 'Point of sale'], 'details' => ['condition', 'brand', 'feature']],
    ],

    /*
     * Categories where length, width and height are worth asking for. Weight is
     * asked for in every category; all of it is optional.
     */
    'measured' => ['home-living', 'gadget', 'baby-kids', 'hobbies', 'pet-supplies', 'sports-fitness', 'automotive', 'tools-hardware', 'agri-farm', 'office-business', 'books-stationery'],

    /*
     * Details a seller can give a product and a shopper can filter by. Each
     * category above lists the ones that apply to it. Option keys are stored;
     * labels can change freely. "multiple" lets a product have several values.
     * Brand has no fixed options: sellers type it.
     */
    'details' => [
        'audience' => [
            'label' => 'For',
            'multiple' => false,
            'options' => ['women' => 'Women', 'men' => 'Men', 'girls' => 'Girls', 'boys' => 'Boys', 'unisex' => 'Unisex', 'babies' => 'Babies'],
        ],
        'condition' => [
            'label' => 'Condition',
            'multiple' => false,
            'options' => ['new' => 'New', 'used' => 'Used / Mitumba'],
        ],
        'material' => [
            'label' => 'Material',
            'multiple' => true,
            'options' => [
                'cotton' => 'Cotton', 'kitenge' => 'Kitenge / Ankara', 'bark-cloth' => 'Bark cloth', 'leather' => 'Leather',
                'denim' => 'Denim', 'linen' => 'Linen', 'polyester' => 'Polyester', 'wool' => 'Wool', 'beads' => 'Beads',
                'gold' => 'Gold', 'silver' => 'Silver', 'wood' => 'Wood', 'metal' => 'Metal', 'plastic' => 'Plastic', 'glass' => 'Glass',
            ],
        ],
        'occasion' => [
            'label' => 'Occasion',
            'multiple' => true,
            'options' => [
                'introduction' => 'Kwanjula / Introduction', 'wedding' => 'Wedding', 'graduation' => 'Graduation',
                'church' => 'Church', 'office' => 'Office', 'casual' => 'Casual', 'party' => 'Party', 'school' => 'School',
            ],
        ],
        'fit' => [
            'label' => 'Fit',
            'multiple' => false,
            // Only clothes have a fit or sleeves; shoes and bags do not.
            'types' => ['Dresses', 'Tops & shirts', 'Trousers & skirts', 'Traditional wear', 'Suits'],
            'options' => [
                'regular' => 'Regular', 'slim' => 'Slim', 'fitted' => 'Fitted', 'loose' => 'Loose / Relaxed',
                'flowy' => 'Flowy', 'oversized' => 'Oversized', 'tailored' => 'Tailored',
            ],
        ],
        'sleeve' => [
            'label' => 'Sleeves',
            'multiple' => false,
            'types' => ['Dresses', 'Tops & shirts', 'Traditional wear'],
            'options' => [
                'sleeveless' => 'Sleeveless', 'short' => 'Short sleeve', 'three-quarter' => '3/4 sleeve',
                'long' => 'Long sleeve', 'off-shoulder' => 'Off-shoulder', 'cap' => 'Cap sleeve',
            ],
        ],
        'brand' => [
            'label' => 'Brand',
            'multiple' => false,
            'options' => null,
        ],
        'feature' => [
            'label' => 'Features',
            'multiple' => true,
            'options' => ['made-in-uganda' => 'Made in Uganda', 'handmade' => 'Handmade'],
        ],
    ],

    'per_page' => (int) env('CATALOG_PER_PAGE', 24),

    // "Customers also viewed": shown only when this many different visitors really looked at both.
    'also_viewed' => [
        'min_viewers' => (int) env('ALSO_VIEWED_MIN_VIEWERS', 3),
        'days' => (int) env('ALSO_VIEWED_DAYS', 90),
    ],

    'offers' => [
        // Orders the marketplace's trader listings. The default is provisional;
        // see the OfferRanking interface in app/Support/Marketplace.
        'ranking' => RotatingOfferRanking::class,
    ],

    'images' => [
        // Any disk from config/filesystems.php. Each image remembers its disk,
        // so switching later (for example to s3) does not break older photos.
        'disk' => env('PRODUCT_IMAGE_DISK', 'public'),
        // Photos of sourced products and offers are only for the people involved. They are stored here, off the public
        // web, and served through an authorised route.
        'private_disk' => env('PRODUCT_PRIVATE_IMAGE_DISK', 'local'),
        'directory' => env('PRODUCT_IMAGE_DIRECTORY', 'products'),
        'max_per_product' => (int) env('PRODUCT_IMAGE_MAX_COUNT', 6),
        'max_kilobytes' => (int) env('PRODUCT_IMAGE_MAX_KB', 5120),
        'max_megapixels' => (int) env('PRODUCT_IMAGE_MAX_MEGAPIXELS', 25),
        'full_size' => 1600,
        'thumbnail_size' => 480,
        'quality' => 80,
    ],

    'inventory' => [
        'reservation_minutes' => (int) env('STOCK_RESERVATION_MINUTES', 30),
        'low_stock_at' => 5,
    ],
];
