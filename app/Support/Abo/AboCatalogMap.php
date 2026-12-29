<?php

namespace App\Support\Abo;

/**
 * Maps Amazon Berkeley Objects (ABO) product_type values and attributes onto
 * ShopMate's existing catalogue categories, subcategories, UGX price ranges,
 * and demo shops.
 *
 * Data source: Amazon Berkeley Objects (ABO) Dataset (CC BY 4.0)
 * https://amazon-berkeley-objects.s3.amazonaws.com/index.html
 */
final class AboCatalogMap
{
    public const SKU_PREFIX = 'ABO-';

    public const SLUG_PREFIX = 'abo-';

    public const SELLER_EMAIL_PREFIX = 'abo.';

    public const SELLER_EMAIL_DOMAIN = '@shopmate.ug';

    /**
     * Target weights across 13 existing ShopMate categories (summing to 1,000).
     * Maximum share is 12.0%, strictly below the 15% per-category cap.
     *
     * @return array<string, int>
     */
    public static function categoryWeights(): array
    {
        return [
            'home-living' => 120,
            'fashion' => 120,
            'gadget' => 100,
            'groceries' => 100,
            'jewelry-watches' => 100,
            'health-wellness' => 90,
            'skincare' => 80,
            'pet-supplies' => 60,
            'tools-hardware' => 60,
            'office-business' => 60,
            'sports-fitness' => 50,
            'books-stationery' => 35,
            'baby-kids' => 25,
        ];
    }

    /**
     * Dedicated ABO test seller accounts (tagged by email prefix `abo.`), one
     * per mapped category so --purge can remove every seeded record cleanly.
     *
     * @return array<string, array{name: string, location: string, district: string, town: string, description: string}>
     */
    public static function demoShops(): array
    {
        return [
            'home-living' => [
                'name' => 'Kampala Living Mart',
                'location' => 'Ntinda, Kampala',
                'district' => 'Kampala',
                'town' => 'Ntinda',
                'description' => 'Home furniture, kitchenware, lighting and decor test storefront.',
            ],
            'fashion' => [
                'name' => 'Acacia Style Collective',
                'location' => 'Kololo, Kampala',
                'district' => 'Kampala',
                'town' => 'Kololo',
                'description' => 'Footwear, bags, apparel and fashion accessories test storefront.',
            ],
            'gadget' => [
                'name' => 'Kikuubo Tech Outlet',
                'location' => 'Kampala Road, Kampala',
                'district' => 'Kampala',
                'town' => 'Central',
                'description' => 'Electronics, audio, computer accessories and home appliances test storefront.',
            ],
            'groceries' => [
                'name' => 'Bugolobi Pantry Goods',
                'location' => 'Bugolobi, Kampala',
                'district' => 'Kampala',
                'town' => 'Bugolobi',
                'description' => 'Pantry staples, beverages, coffee, spices and snacks test storefront.',
            ],
            'jewelry-watches' => [
                'name' => 'Victoria Gems & Timepieces',
                'location' => 'Nakasero, Kampala',
                'district' => 'Kampala',
                'town' => 'Nakasero',
                'description' => 'Fine jewelry, rings, necklaces, earrings and watches test storefront.',
            ],
            'health-wellness' => [
                'name' => 'Mulago Wellness Hub',
                'location' => 'Mulago, Kampala',
                'district' => 'Kampala',
                'town' => 'Mulago',
                'description' => 'Vitamins, supplements and everyday personal care test storefront.',
            ],
            'skincare' => [
                'name' => 'Entebbe Beauty Studio',
                'location' => 'Entebbe, Wakiso',
                'district' => 'Wakiso',
                'town' => 'Entebbe',
                'description' => 'Skincare, haircare, fragrances and cosmetics test storefront.',
            ],
            'pet-supplies' => [
                'name' => 'Muyenga Pet Corner',
                'location' => 'Muyenga, Kampala',
                'district' => 'Kampala',
                'town' => 'Muyenga',
                'description' => 'Pet food, pet care essentials and pet toys test storefront.',
            ],
            'tools-hardware' => [
                'name' => 'Ndeeba Hardware Depot',
                'location' => 'Ndeeba, Kampala',
                'district' => 'Kampala',
                'town' => 'Ndeeba',
                'description' => 'Hand tools, power tools, fittings and building hardware test storefront.',
            ],
            'office-business' => [
                'name' => 'Nakasero Office Supply Co.',
                'location' => 'Nakasero, Kampala',
                'district' => 'Kampala',
                'town' => 'Nakasero',
                'description' => 'Office desks, chairs, filing, packaging and business essentials test storefront.',
            ],
            'sports-fitness' => [
                'name' => 'Lugogo Sports & Outdoor',
                'location' => 'Lugogo, Kampala',
                'district' => 'Kampala',
                'town' => 'Lugogo',
                'description' => 'Fitness equipment, team sports and outdoor gear test storefront.',
            ],
            'books-stationery' => [
                'name' => 'Makerere Books & Paper',
                'location' => 'Wandegeya, Kampala',
                'district' => 'Kampala',
                'town' => 'Wandegeya',
                'description' => 'Notebooks, writing instruments, books and school supplies test storefront.',
            ],
            'baby-kids' => [
                'name' => 'Bukoto Baby & Kids',
                'location' => 'Bukoto, Kampala',
                'district' => 'Kampala',
                'town' => 'Bukoto',
                'description' => 'Baby care, feeding, clothing and kids toys test storefront.',
            ],
        ];
    }

    /**
     * Maps an ABO product_type string to [category_slug, subcategory_name]
     * where both values exist in config('catalog.categories').
     *
     * @return array{0: string, 1: string}|null
     */
    public static function mapProductType(string $productType): ?array
    {
        $type = strtoupper(trim($productType));

        if ($type === '') {
            return null;
        }

        $exact = self::exactTypeMap();

        if (isset($exact[$type])) {
            return $exact[$type];
        }

        // Conservative keyword fallback for less-common ABO product_type values.
        return match (true) {
            str_contains($type, 'PHONE_CASE') || str_contains($type, 'SCREEN_PROTECTOR') => ['gadget', 'Accessories'],
            str_contains($type, 'HEADPHONE') || str_contains($type, 'SPEAKER') || str_contains($type, 'AUDIO') => ['gadget', 'Audio'],
            str_contains($type, 'COMPUTER') || str_contains($type, 'KEYBOARD') || str_contains($type, 'MOUSE') || str_contains($type, 'LAPTOP') => ['gadget', 'Laptops & computers'],
            str_contains($type, 'CHARGER') || str_contains($type, 'CABLE') || str_contains($type, 'ADAPTER') || str_contains($type, 'ELECTRONIC') => ['gadget', 'Accessories'],
            str_contains($type, 'SOFA') || str_contains($type, 'CHAIR') || str_contains($type, 'TABLE') || str_contains($type, 'BED') || str_contains($type, 'CABINET') || str_contains($type, 'SHELF') || str_contains($type, 'FURNITURE') => ['home-living', 'Furniture'],
            str_contains($type, 'LAMP') || str_contains($type, 'LIGHT') => ['home-living', 'Lighting'],
            str_contains($type, 'PILLOW') || str_contains($type, 'SHEET') || str_contains($type, 'BLANKET') || str_contains($type, 'BEDDING') || str_contains($type, 'MATTRESS') => ['home-living', 'Bedding'],
            str_contains($type, 'COOKWARE') || str_contains($type, 'PAN') || str_contains($type, 'POT') => ['home-living', 'Cookware'],
            str_contains($type, 'KITCHEN') || str_contains($type, 'CUP') || str_contains($type, 'MUG') || str_contains($type, 'DISH') || str_contains($type, 'BOWL') => ['home-living', 'Kitchen'],
            str_contains($type, 'RUG') || str_contains($type, 'MIRROR') || str_contains($type, 'CURTAIN') || str_contains($type, 'DECOR') || str_contains($type, 'ART') => ['home-living', 'Decor'],
            str_contains($type, 'CLEANING') || str_contains($type, 'DETERGENT') || str_contains($type, 'LAUNDRY') => ['home-living', 'Cleaning & laundry'],
            str_contains($type, 'STORAGE') || str_contains($type, 'HANGER') || str_contains($type, 'BASKET') => ['home-living', 'Storage'],
            str_contains($type, 'SHOE') || str_contains($type, 'BOOT') || str_contains($type, 'SANDAL') || str_contains($type, 'SLIPPER') => ['fashion', 'Shoes'],
            str_contains($type, 'HANDBAG') || str_contains($type, 'BACKPACK') || str_contains($type, 'LUGGAGE') || str_contains($type, 'SUITCASE') || str_contains($type, 'WALLET') || str_contains($type, 'TOTE') => ['fashion', 'Bags'],
            str_contains($type, 'DRESS') => ['fashion', 'Dresses'],
            str_contains($type, 'SHIRT') || str_contains($type, 'SWEATER') || str_contains($type, 'COAT') || str_contains($type, 'JACKET') || str_contains($type, 'BLOUSE') => ['fashion', 'Tops & shirts'],
            str_contains($type, 'PANTS') || str_contains($type, 'SHORTS') || str_contains($type, 'SKIRT') || str_contains($type, 'JEANS') => ['fashion', 'Trousers & skirts'],
            str_contains($type, 'EARRING') || str_contains($type, 'NECKLACE') || str_contains($type, 'BRACELET') || str_contains($type, 'JEWELRY') || str_contains($type, 'FINERING') || str_contains($type, 'RING') => ['jewelry-watches', 'Jewelry'],
            str_contains($type, 'WATCH') => ['jewelry-watches', 'Watches'],
            str_contains($type, 'VITAMIN') || str_contains($type, 'SUPPLEMENT') => ['health-wellness', 'Supplements'],
            str_contains($type, 'MEDICATION') || str_contains($type, 'FIRST_AID') || str_contains($type, 'MEDICAL') => ['health-wellness', 'Medical supplies'],
            str_contains($type, 'SKIN') || str_contains($type, 'LOTION') || str_contains($type, 'MOISTURIZER') => ['skincare', 'Skin care'],
            str_contains($type, 'HAIR') || str_contains($type, 'SHAMPOO') || str_contains($type, 'CONDITIONER') => ['skincare', 'Hair care'],
            str_contains($type, 'LIP_') || str_contains($type, 'LIPSTICK') => ['skincare', 'Lipstick'],
            str_contains($type, 'COSMETIC') || str_contains($type, 'MAKEUP') || str_contains($type, 'MASCARA') => ['skincare', 'Makeup'],
            str_contains($type, 'FRAGRANCE') || str_contains($type, 'PERFUME') => ['skincare', 'Perfumes'],
            str_contains($type, 'NAIL_') => ['skincare', 'Nail care'],
            str_contains($type, 'PET_') || str_contains($type, 'ANIMAL_') => ['pet-supplies', 'Pet care'],
            str_contains($type, 'TOOL') || str_contains($type, 'WRENCH') || str_contains($type, 'DRILL') || str_contains($type, 'SAW') => ['tools-hardware', 'Hand tools'],
            str_contains($type, 'HARDWARE') || str_contains($type, 'FAUCET') || str_contains($type, 'PLUMBING') || str_contains($type, 'LOCK') => ['tools-hardware', 'Building supplies'],
            str_contains($type, 'OFFICE') || str_contains($type, 'DESK') || str_contains($type, 'BINDER') || str_contains($type, 'FOLDER') => ['office-business', 'Office furniture'],
            str_contains($type, 'SPORT') || str_contains($type, 'FITNESS') || str_contains($type, 'EXERCISE') => ['sports-fitness', 'Fitness'],
            str_contains($type, 'OUTDOOR') || str_contains($type, 'CAMPING') => ['sports-fitness', 'Outdoor'],
            str_contains($type, 'BOOK') => ['books-stationery', 'Books'],
            str_contains($type, 'PAPER_HOLDER') || str_contains($type, 'TOWEL_HOLDER') || str_contains($type, 'BATHROOM') => ['home-living', 'Decor'],
            str_contains($type, 'WRITING') || str_contains($type, 'PEN') || str_contains($type, 'PENCIL') || str_contains($type, 'NOTEBOOK') || str_contains($type, 'PAPER') => ['books-stationery', 'School supplies'],
            str_contains($type, 'BABY') || str_contains($type, 'DIAPER') || str_contains($type, 'STROLLER') => ['baby-kids', 'Baby care'],
            str_contains($type, 'TOY') || str_contains($type, 'PUZZLE') || str_contains($type, 'DOLL') => ['baby-kids', 'Toys'],
            str_contains($type, 'COFFEE') || str_contains($type, 'TEA') || str_contains($type, 'BEVERAGE') || str_contains($type, 'JUICE') => ['groceries', 'Drinks'],
            str_contains($type, 'SNACK') || str_contains($type, 'CANDY') || str_contains($type, 'CHOCOLATE') || str_contains($type, 'COOKIE') => ['groceries', 'Snacks'],
            str_contains($type, 'SAUCE') || str_contains($type, 'SPICE') || str_contains($type, 'HERB') || str_contains($type, 'SEASONING') => ['groceries', 'Spices & sauces'],
            str_contains($type, 'GROCERY') || str_contains($type, 'FOOD') || str_contains($type, 'NUT') || str_contains($type, 'CEREAL') || str_contains($type, 'PASTA') => ['groceries', 'Food staples'],
            default => null,
        };
    }

    /**
     * Realistic Ugandan Shilling (UGX) price bounds [min, max, roundingStep] per
     * category and optional subcategory override.
     *
     * @return array{0: int, 1: int, 2: int}
     */
    public static function priceRange(string $category, ?string $subcategory): array
    {
        $subOverrides = [
            'home-living:Furniture' => [180000, 1800000, 10000],
            'home-living:Lighting' => [35000, 420000, 5000],
            'home-living:Bedding' => [45000, 320000, 5000],
            'home-living:Cookware' => [35000, 380000, 5000],
            'home-living:Cleaning & laundry' => [15000, 85000, 1000],
            'fashion:Shoes' => [55000, 380000, 5000],
            'fashion:Bags' => [45000, 420000, 5000],
            'fashion:Dresses' => [45000, 260000, 5000],
            'fashion:Accessories' => [20000, 160000, 1000],
            'gadget:Accessories' => [18000, 145000, 1000],
            'gadget:Audio' => [45000, 680000, 5000],
            'gadget:Laptops & computers' => [65000, 1450000, 5000],
            'gadget:Appliances' => [75000, 950000, 5000],
            'gadget:Solar & power' => [35000, 450000, 5000],
            'jewelry-watches:Watches' => [65000, 950000, 5000],
            'jewelry-watches:Jewelry' => [35000, 650000, 5000],
            'tools-hardware:Power tools' => [140000, 650000, 5000],
            'office-business:Office furniture' => [120000, 850000, 5000],
            'office-business:Packaging' => [15000, 140000, 1000],
        ];

        $key = "{$category}:{$subcategory}";

        if ($subcategory !== null && isset($subOverrides[$key])) {
            return $subOverrides[$key];
        }

        return match ($category) {
            'home-living' => [25000, 450000, 5000],
            'fashion' => [30000, 320000, 5000],
            'gadget' => [25000, 650000, 5000],
            'groceries' => [8000, 95000, 1000],
            'jewelry-watches' => [35000, 750000, 5000],
            'health-wellness' => [15000, 220000, 1000],
            'skincare' => [15000, 260000, 1000],
            'pet-supplies' => [18000, 240000, 1000],
            'tools-hardware' => [20000, 420000, 5000],
            'office-business' => [18000, 350000, 5000],
            'sports-fitness' => [25000, 550000, 5000],
            'books-stationery' => [10000, 120000, 1000],
            'baby-kids' => [20000, 380000, 5000],
            default => [20000, 250000, 5000],
        };
    }

    /**
     * Maps free-text ABO material/fabric values to ShopMate's allowed material keys.
     *
     * @param  list<string>  $rawMaterials
     * @return list<string>
     */
    public static function mapMaterials(array $rawMaterials): array
    {
        $haystack = strtolower(implode(' ', $rawMaterials));

        if ($haystack === '') {
            return [];
        }

        $keywords = [
            'cotton' => ['cotton'],
            'leather' => ['leather', 'suede'],
            'denim' => ['denim'],
            'linen' => ['linen'],
            'polyester' => ['polyester', 'microfiber', 'nylon'],
            'wool' => ['wool', 'cashmere', 'fleece'],
            'beads' => ['bead'],
            'gold' => ['gold'],
            'silver' => ['silver', 'sterling'],
            'wood' => ['wood', 'oak', 'pine', 'walnut', 'mahogany', 'bamboo', 'mdf', 'plywood'],
            'metal' => ['metal', 'steel', 'iron', 'aluminum', 'aluminium', 'brass', 'copper', 'alloy', 'chrome'],
            'plastic' => ['plastic', 'silicone', 'acrylic', 'polypropylene', 'abs', 'pvc', 'petg', 'resin', 'rubber', 'tpu'],
            'glass' => ['glass', 'crystal'],
        ];

        $matched = [];

        foreach ($keywords as $key => $terms) {
            foreach ($terms as $term) {
                if (str_contains($haystack, $term)) {
                    $matched[] = $key;
                    break;
                }
            }
        }

        return array_values(array_unique($matched));
    }

    /**
     * Infers a ShopMate audience key from an ABO product title or category path.
     */
    public static function inferAudience(string $text, string $category): ?string
    {
        $lower = strtolower($text);

        if ($category === 'baby-kids') {
            if (preg_match('/\b(baby|babies|infant|newborn|toddler)\b/', $lower) === 1) {
                return 'babies';
            }
            if (preg_match('/\b(girl|girls)\b/', $lower) === 1) {
                return 'girls';
            }
            if (preg_match('/\b(boy|boys)\b/', $lower) === 1) {
                return 'boys';
            }

            return 'unisex';
        }

        if (preg_match('/\b(women|women\'s|womens|ladies|female)\b/', $lower) === 1) {
            return 'women';
        }
        if (preg_match('/\b(men|men\'s|mens|gentlemen|male)\b/', $lower) === 1) {
            return 'men';
        }
        if (preg_match('/\b(girl|girls)\b/', $lower) === 1) {
            return 'girls';
        }
        if (preg_match('/\b(boy|boys)\b/', $lower) === 1) {
            return 'boys';
        }
        if (preg_match('/\b(unisex)\b/', $lower) === 1) {
            return 'unisex';
        }

        return null;
    }

    /**
     * Computes exact per-category target counts for a given total count,
     * keeping every category strictly at or below floor(total * 0.15).
     *
     * @return array<string, int>
     */
    public static function targetCountsForTotal(int $total): array
    {
        $weights = self::categoryWeights();
        $weightSum = array_sum($weights);
        $maxPerCategory = max(1, (int) floor($total * 0.15));
        $targets = [];
        $remainders = [];
        $assigned = 0;

        foreach ($weights as $slug => $weight) {
            $exact = ($total * $weight) / $weightSum;
            $base = min($maxPerCategory, (int) floor($exact));
            $targets[$slug] = $base;
            $remainders[$slug] = $exact - $base;
            $assigned += $base;
        }

        // Ensure every category gets at least 1 when total >= category count.
        if ($total >= count($weights)) {
            foreach ($targets as $slug => $count) {
                if ($count === 0) {
                    $targets[$slug] = 1;
                    $assigned++;
                }
            }
        }

        // Adjust up or down to match $total exactly without violating the 15% cap.
        arsort($remainders);

        while ($assigned < $total) {
            $progressed = false;

            foreach (array_keys($remainders) as $slug) {
                if ($assigned >= $total) {
                    break;
                }

                if ($targets[$slug] < $maxPerCategory) {
                    $targets[$slug]++;
                    $assigned++;
                    $progressed = true;
                }
            }

            if (! $progressed) {
                break;
            }
        }

        asort($remainders);

        while ($assigned > $total) {
            $progressed = false;

            foreach (array_keys($remainders) as $slug) {
                if ($assigned <= $total) {
                    break;
                }

                if ($targets[$slug] > 1) {
                    $targets[$slug]--;
                    $assigned--;
                    $progressed = true;
                }
            }

            if (! $progressed) {
                break;
            }
        }

        return $targets;
    }

    /**
     * @return array<string, array{0: string, 1: string}>
     */
    private static function exactTypeMap(): array
    {
        return [
            // Home & Living
            'CHAIR' => ['home-living', 'Furniture'],
            'SOFA' => ['home-living', 'Furniture'],
            'TABLE' => ['home-living', 'Furniture'],
            'OTTOMAN' => ['home-living', 'Furniture'],
            'STOOL_SEATING' => ['home-living', 'Furniture'],
            'BED' => ['home-living', 'Furniture'],
            'HEADBOARD' => ['home-living', 'Furniture'],
            'CABINET' => ['home-living', 'Furniture'],
            'SHELF' => ['home-living', 'Furniture'],
            'BEAN_BAG_CHAIR' => ['home-living', 'Furniture'],
            'FURNITURE' => ['home-living', 'Furniture'],
            'BENCH' => ['home-living', 'Furniture'],
            'KITCHEN' => ['home-living', 'Kitchen'],
            'DRINKING_CUP' => ['home-living', 'Kitchen'],
            'FLATWARE' => ['home-living', 'Kitchen'],
            'JAR' => ['home-living', 'Kitchen'],
            'CUTTING_BOARD' => ['home-living', 'Kitchen'],
            'COOKWARE' => ['home-living', 'Cookware'],
            'BAKEWARE' => ['home-living', 'Cookware'],
            'HOME_BED_AND_BATH' => ['home-living', 'Bedding'],
            'PILLOW' => ['home-living', 'Bedding'],
            'FLAT_SHEET' => ['home-living', 'Bedding'],
            'BED_LINEN_SET' => ['home-living', 'Bedding'],
            'BLANKET' => ['home-living', 'Bedding'],
            'TOWEL' => ['home-living', 'Bedding'],
            'RUG' => ['home-living', 'Decor'],
            'WALL_ART' => ['home-living', 'Decor'],
            'HOME_MIRROR' => ['home-living', 'Decor'],
            'HOME_FURNITURE_AND_DECOR' => ['home-living', 'Decor'],
            'HOME' => ['home-living', 'Decor'],
            'FURNITURE_COVER' => ['home-living', 'Decor'],
            'CURTAIN' => ['home-living', 'Decor'],
            'PICTURE_FRAME' => ['home-living', 'Decor'],
            'PLANTER' => ['home-living', 'Decor'],
            'TOILET_PAPER_HOLDER' => ['home-living', 'Decor'],
            'PAPER_TOWEL_HOLDER' => ['home-living', 'Kitchen'],
            'TISSUE_HOLDER' => ['home-living', 'Decor'],
            'CANDLE' => ['home-living', 'Decor'],
            'LAMP' => ['home-living', 'Lighting'],
            'LIGHT_FIXTURE' => ['home-living', 'Lighting'],
            'LIGHT_BULB' => ['home-living', 'Lighting'],
            'CLEANING_AGENT' => ['home-living', 'Cleaning & laundry'],
            'LAUNDRY_DETERGENT' => ['home-living', 'Cleaning & laundry'],
            'JANITORIAL_SUPPLY' => ['home-living', 'Cleaning & laundry'],
            'WASTE_BAG' => ['home-living', 'Cleaning & laundry'],
            'STORAGE_BOX' => ['home-living', 'Storage'],
            'STORAGE_HOOK' => ['home-living', 'Storage'],
            'CLOTHES_HANGER' => ['home-living', 'Storage'],
            'BASKET' => ['home-living', 'Storage'],

            // Fashion
            'SHOES' => ['fashion', 'Shoes'],
            'SANDAL' => ['fashion', 'Shoes'],
            'BOOT' => ['fashion', 'Shoes'],
            'TECHNICAL_SPORT_SHOE' => ['fashion', 'Shoes'],
            'SLIPPER' => ['fashion', 'Shoes'],
            'HANDBAG' => ['fashion', 'Bags'],
            'BACKPACK' => ['fashion', 'Bags'],
            'SUITCASE' => ['fashion', 'Bags'],
            'WALLET' => ['fashion', 'Bags'],
            'LUGGAGE' => ['fashion', 'Bags'],
            'DUFFEL_BAG' => ['fashion', 'Bags'],
            'HAT' => ['fashion', 'Accessories'],
            'UMBRELLA' => ['fashion', 'Accessories'],
            'SUNGLASSES' => ['fashion', 'Accessories'],
            'ACCESSORY' => ['fashion', 'Accessories'],
            'APPAREL_BELT' => ['fashion', 'Accessories'],
            'SCARF' => ['fashion', 'Accessories'],
            'DRESS' => ['fashion', 'Dresses'],
            'SHIRT' => ['fashion', 'Tops & shirts'],
            'SWEATER' => ['fashion', 'Tops & shirts'],
            'COAT' => ['fashion', 'Tops & shirts'],
            'PANTS' => ['fashion', 'Trousers & skirts'],
            'SHORTS' => ['fashion', 'Trousers & skirts'],
            'SKIRT' => ['fashion', 'Trousers & skirts'],
            'SUIT' => ['fashion', 'Suits'],

            // Electronics
            'CELLULAR_PHONE_CASE' => ['gadget', 'Accessories'],
            'SCREEN_PROTECTOR' => ['gadget', 'Accessories'],
            'PORTABLE_ELECTRONIC_DEVICE_COVER' => ['gadget', 'Accessories'],
            'CHARGING_ADAPTER' => ['gadget', 'Accessories'],
            'ELECTRONIC_ADAPTER' => ['gadget', 'Accessories'],
            'WIRELESS_ACCESSORY' => ['gadget', 'Accessories'],
            'ELECTRONIC_CABLE' => ['gadget', 'Accessories'],
            'CE_ACCESSORY' => ['gadget', 'Accessories'],
            'HEADPHONES' => ['gadget', 'Audio'],
            'SPEAKERS' => ['gadget', 'Audio'],
            'COMPUTER_ADD_ON' => ['gadget', 'Laptops & computers'],
            'COMPUTER_INPUT_DEVICE' => ['gadget', 'Laptops & computers'],
            'KEYBOARDS' => ['gadget', 'Laptops & computers'],
            'ELECTRIC_FAN' => ['gadget', 'Appliances'],
            'SMALL_HOME_APPLIANCES' => ['gadget', 'Appliances'],
            'COFFEE_MAKER' => ['gadget', 'Appliances'],
            'BLENDER' => ['gadget', 'Appliances'],
            'BATTERY' => ['gadget', 'Solar & power'],
            'POWER_BANK' => ['gadget', 'Solar & power'],

            // Groceries
            'GROCERY' => ['groceries', 'Food staples'],
            'LEGUME' => ['groceries', 'Food staples'],
            'BREAD' => ['groceries', 'Food staples'],
            'DAIRY_BASED_CHEESE' => ['groceries', 'Food staples'],
            'CEREAL' => ['groceries', 'Food staples'],
            'PASTA' => ['groceries', 'Food staples'],
            'RICE_MIX' => ['groceries', 'Food staples'],
            'VEGETABLE' => ['groceries', 'Fresh produce'],
            'FRUIT' => ['groceries', 'Fresh produce'],
            'EDIBLE_OIL_VEGETABLE' => ['groceries', 'Cooking oil'],
            'HERB' => ['groceries', 'Spices & sauces'],
            'SAUCE' => ['groceries', 'Spices & sauces'],
            'CONDIMENT' => ['groceries', 'Spices & sauces'],
            'SEASONING' => ['groceries', 'Spices & sauces'],
            'COFFEE' => ['groceries', 'Drinks'],
            'TEA' => ['groceries', 'Drinks'],
            'BEVERAGE' => ['groceries', 'Drinks'],
            'JUICE' => ['groceries', 'Drinks'],
            'SNACK_MIX' => ['groceries', 'Snacks'],
            'CANDY' => ['groceries', 'Snacks'],
            'CHOCOLATE' => ['groceries', 'Snacks'],
            'NUTS' => ['groceries', 'Snacks'],
            'FOOD_SERVICE_SUPPLY' => ['groceries', 'Household'],

            // Jewelry & Watches
            'FINEEARRING' => ['jewelry-watches', 'Jewelry'],
            'EARRING' => ['jewelry-watches', 'Jewelry'],
            'FINERING' => ['jewelry-watches', 'Jewelry'],
            'RING' => ['jewelry-watches', 'Jewelry'],
            'FINENECKLACEBRACELETANKLET' => ['jewelry-watches', 'Jewelry'],
            'NECKLACE' => ['jewelry-watches', 'Jewelry'],
            'BRACELET' => ['jewelry-watches', 'Jewelry'],
            'CHARM' => ['jewelry-watches', 'Jewelry'],
            'BODY_JEWELRY' => ['jewelry-watches', 'Jewelry'],
            'WATCH' => ['jewelry-watches', 'Watches'],

            // Health & Wellness
            'VITAMIN' => ['health-wellness', 'Supplements'],
            'NUTRITIONAL_SUPPLEMENT' => ['health-wellness', 'Supplements'],
            'HERBAL_SUPPLEMENT' => ['health-wellness', 'Supplements'],
            'MINERAL_SUPPLEMENT' => ['health-wellness', 'Supplements'],
            'HEALTH_PERSONAL_CARE' => ['health-wellness', 'Personal care'],
            'PERSONAL_CARE_APPLIANCE' => ['health-wellness', 'Personal care'],
            'TOOTHBRUSH' => ['health-wellness', 'Personal care'],
            'MEDICATION' => ['health-wellness', 'Medical supplies'],
            'FIRST_AID' => ['health-wellness', 'Medical supplies'],
            'THERMOMETER' => ['health-wellness', 'Medical supplies'],

            // Beauty & Care
            'BEAUTY' => ['skincare', 'Skin care'],
            'SKIN_MOISTURIZER' => ['skincare', 'Skin care'],
            'SKIN_CLEANING_AGENT' => ['skincare', 'Skin care'],
            'SKIN_TREATMENT_MASK' => ['skincare', 'Face oils & serums'],
            'SUNSCREEN' => ['skincare', 'Skin care'],
            'BODY_LOTION' => ['skincare', 'Body lotion & oils'],
            'HAIR_CARE' => ['skincare', 'Hair care'],
            'SHAMPOO' => ['skincare', 'Hair care'],
            'CONDITIONER' => ['skincare', 'Hair care'],
            'HAIR_STYLING_AGENT' => ['skincare', 'Hair care'],
            'LIP_COLOR' => ['skincare', 'Lipstick'],
            'COSMETIC_POWDER' => ['skincare', 'Foundation & powder'],
            'COSMETIC_BRUSH' => ['skincare', 'Makeup brushes'],
            'MAKEUP' => ['skincare', 'Makeup'],
            'MASCARA' => ['skincare', 'Makeup'],
            'FRAGRANCE' => ['skincare', 'Perfumes'],
            'NAIL_POLISH' => ['skincare', 'Nail care'],

            // Pet Supplies
            'PET_SUPPLIES' => ['pet-supplies', 'Pet care'],
            'PET_FOOD' => ['pet-supplies', 'Pet food'],
            'PET_BED_MAT' => ['pet-supplies', 'Pet care'],
            'ANIMAL_COLLAR' => ['pet-supplies', 'Pet care'],
            'LEASH' => ['pet-supplies', 'Pet care'],
            'PET_TOY' => ['pet-supplies', 'Pet toys'],

            // Tools & Hardware
            'TOOLS' => ['tools-hardware', 'Hand tools'],
            'WRENCH' => ['tools-hardware', 'Hand tools'],
            'SCREWDRIVER' => ['tools-hardware', 'Hand tools'],
            'PLIERS' => ['tools-hardware', 'Hand tools'],
            'MEASURING_TOOL' => ['tools-hardware', 'Hand tools'],
            'POWER_TOOL' => ['tools-hardware', 'Power tools'],
            'DRILL' => ['tools-hardware', 'Power tools'],
            'HARDWARE_HANDLE' => ['tools-hardware', 'Building supplies'],
            'HARDWARE' => ['tools-hardware', 'Building supplies'],
            'FAUCET' => ['tools-hardware', 'Building supplies'],
            'LOCK' => ['tools-hardware', 'Building supplies'],
            'MECHANICAL_COMPONENTS' => ['tools-hardware', 'Building supplies'],
            'BUILDING_MATERIAL' => ['tools-hardware', 'Building supplies'],
            'PLUMBING_FIXTURE' => ['tools-hardware', 'Building supplies'],

            // Office & Business
            'DESK' => ['office-business', 'Office furniture'],
            'OFFICE_CHAIR' => ['office-business', 'Office furniture'],
            'OFFICE_FURNITURE' => ['office-business', 'Office furniture'],
            'STORAGE_BINDER' => ['office-business', 'Office furniture'],
            'FILE_FOLDER' => ['office-business', 'Office furniture'],
            'SHIPPING_BOX' => ['office-business', 'Packaging'],
            'ENVELOPE' => ['office-business', 'Packaging'],
            'PACKAGING_TAPE' => ['office-business', 'Packaging'],
            'CALCULATOR' => ['office-business', 'Point of sale'],
            'LABEL' => ['office-business', 'Packaging'],
            'OFFICE_ELECTRONICS' => ['office-business', 'Point of sale'],

            // Sports & Fitness
            'SPORTING_GOODS' => ['sports-fitness', 'Fitness'],
            'EXERCISE_MAT' => ['sports-fitness', 'Fitness'],
            'STRENGTH_TRAINING_EQUIPMENT' => ['sports-fitness', 'Fitness'],
            'FITNESS_BENCH' => ['sports-fitness', 'Fitness'],
            'BALL' => ['sports-fitness', 'Team sports'],
            'OUTDOOR_LIVING' => ['sports-fitness', 'Outdoor'],
            'OUTDOOR_RECREATION_PRODUCT' => ['sports-fitness', 'Outdoor'],
            'TENT' => ['sports-fitness', 'Outdoor'],
            'WATER_BOTTLE' => ['sports-fitness', 'Outdoor'],

            // Books & Stationery
            'OFFICE_PRODUCTS' => ['books-stationery', 'Office supplies'],
            'WRITING_INSTRUMENT' => ['books-stationery', 'School supplies'],
            'NOTEBOOK' => ['books-stationery', 'School supplies'],
            'PAPER_PRODUCT' => ['books-stationery', 'Office supplies'],
            'ART_CRAFT_KIT' => ['books-stationery', 'School supplies'],
            'MARKER' => ['books-stationery', 'School supplies'],
            'ABIS_BOOK' => ['books-stationery', 'Books'],
            'BOOK' => ['books-stationery', 'Books'],

            // Baby & Kids
            'BABY_PRODUCT' => ['baby-kids', 'Baby care'],
            'STROLLER' => ['baby-kids', 'Baby care'],
            'DIAPER' => ['baby-kids', 'Diapers'],
            'BABY_BOTTLE' => ['baby-kids', 'Feeding'],
            'TOYS_AND_GAMES' => ['baby-kids', 'Toys'],
            'PUZZLE' => ['baby-kids', 'Toys'],
            'DOLL' => ['baby-kids', 'Toys'],
        ];
    }
}
