<?php

return [

    /*
     * The marketplace taxonomy. Keys are stored on products; changing a key
     * needs a data migration.
     */
    'categories' => [
        'skincare' => ['name' => 'Beauty & Care', 'subcategories' => ['Skin care', 'Hair care', 'Perfumes', 'Makeup']],
        'home-living' => ['name' => 'Home & Living', 'subcategories' => ['Furniture', 'Kitchen', 'Bedding', 'Decor']],
        'gadget' => ['name' => 'Electronics', 'subcategories' => ['Phones', 'Audio', 'Appliances', 'Accessories']],
        'groceries' => ['name' => 'Groceries', 'subcategories' => ['Food staples', 'Drinks', 'Snacks', 'Household']],
        'baby-kids' => ['name' => 'Baby & Kids', 'subcategories' => ['Baby care', 'Toys', 'Kids clothing', 'School']],
        'hobbies' => ['name' => 'Hobbies', 'subcategories' => ['Crafts', 'Music', 'Games', 'Gardening']],
        'pet-supplies' => ['name' => 'Pet Supplies', 'subcategories' => ['Pet food', 'Pet care', 'Pet toys']],
        'fashion' => ['name' => 'Fashion', 'subcategories' => ['Women', 'Men', 'Shoes', 'Bags']],
        'sports-fitness' => ['name' => 'Sports & Fitness', 'subcategories' => ['Fitness', 'Team sports', 'Outdoor']],
        'automotive' => ['name' => 'Automotive', 'subcategories' => ['Car parts', 'Motorcycle parts', 'Car care']],
        'books-stationery' => ['name' => 'Books & Stationery', 'subcategories' => ['Books', 'Office supplies', 'School supplies']],
        'health-wellness' => ['name' => 'Health & Wellness', 'subcategories' => ['Supplements', 'Personal care', 'Medical supplies']],
        'tools-hardware' => ['name' => 'Tools & Hardware', 'subcategories' => ['Hand tools', 'Power tools', 'Building supplies']],
        'agri-farm' => ['name' => 'Agri & Farm', 'subcategories' => ['Seeds', 'Farm tools', 'Animal feed']],
        'jewelry-watches' => ['name' => 'Jewelry & Watches', 'subcategories' => ['Jewelry', 'Watches']],
        'office-business' => ['name' => 'Office & Business', 'subcategories' => ['Office furniture', 'Packaging', 'Point of sale']],
    ],

    'per_page' => (int) env('CATALOG_PER_PAGE', 24),

    'images' => [
        // Any disk from config/filesystems.php. Each image remembers its disk,
        // so switching later (for example to s3) does not break older photos.
        'disk' => env('PRODUCT_IMAGE_DISK', 'public'),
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
