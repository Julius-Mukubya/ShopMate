<?php

namespace App\Support;

use App\Enums\RequestStatus;
use App\Models\Campaign;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\SourcingRequest;
use App\Seo\ProductSeo;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/**
 * One place that decides what a product, shop or request looks like to a
 * visitor, so every page shows the same facts about the same record.
 */
class Catalog
{
    /** @return Builder<Product> */
    public static function products(): Builder
    {
        return Product::query()
            ->published()
            ->with(['seller:id,name,role,can_sell,suspended_at', 'seller.sellerProfile', 'primaryImage', 'variants', 'activeReservations'])
            ->withAvg('reviews', 'rating')
            ->withCount('reviews');
    }

    /** @return array<string, mixed> */
    public static function card(Product $product): array
    {
        $profile = $product->seller->sellerProfile;
        $prices = $product->variants->isEmpty()
            ? collect([(float) $product->price])
            : $product->variants->map(fn ($variant): float => (float) ($variant->price ?? $product->price));
        $free = $product->totalFreeStock();
        $rating = $product->getAttribute('reviews_avg_rating');

        return [
            'id' => $product->id,
            // The product's own address, so links lead straight to it and not through a redirect.
            'url' => ProductSeo::path($product),
            // Unique among cards: a broker's offer on the same product has its own.
            'key' => "p{$product->id}",
            'offer' => null,
            'name' => $product->name,
            'price' => $prices->min(),
            'priceVaries' => $prices->unique()->count() > 1,
            'compareAtPrice' => $product->discountPercent() !== null ? (float) $product->compare_at_price : null,
            'discountPercent' => $product->discountPercent(),
            'image' => $product->primaryImage?->thumbnailUrl(),
            'seller' => $profile->business_name ?? $product->seller->name,
            'sellerId' => $product->seller_id,
            'location' => $profile?->location,
            'isVerified' => (bool) $profile?->is_verified,
            'rating' => $rating !== null ? round((float) $rating, 1) : null,
            'reviewCount' => (int) $product->getAttribute('reviews_count'),
            'stock' => self::stockLabel($free),
            'inStock' => $free !== 0,
            // A choice is only needed between two or more; a single option goes into the cart as it is.
            'hasOptions' => $product->variants->count() > 1,
            'variantId' => $product->variants->count() === 1 ? $product->variants->first()?->id : null,
            'minOrder' => $product->min_order_quantity,
        ];
    }

    public static function stockLabel(?int $free): string
    {
        return match (true) {
            $free === null => 'Available',
            $free === 0 => 'Out of stock',
            $free <= (int) config('catalog.inventory.low_stock_at', 5) => "Only {$free} left",
            default => 'In stock',
        };
    }

    /** @return Builder<SellerProfile> */
    public static function shops(): Builder
    {
        return SellerProfile::query()->open()->addSelect([
            'products_count' => Product::query()
                ->published()
                ->selectRaw('count(*)')
                ->whereColumn('products.seller_id', 'seller_profiles.user_id'),
        ])->addSelect('seller_profiles.*');
    }

    /** @return array<string, mixed> */
    public static function shop(SellerProfile $profile): array
    {
        return [
            'id' => $profile->user_id,
            'name' => $profile->business_name,
            'logo' => $profile->logoUrl(),
            'category' => self::categoryName($profile->category),
            // The raw id, so pages can show the category's photo.
            'categoryId' => $profile->category,
            'location' => $profile->location,
            'description' => $profile->description,
            'isVerified' => $profile->is_verified,
            'isAcceptingBrokers' => $profile->is_accepting_brokers,
            'maxMarkupPercent' => (float) $profile->max_markup_percent,
            'productCount' => (int) $profile->getAttribute('products_count'),
        ];
    }

    /**
     * Thumbnails of a shop's newest products, for shop cards.
     *
     * @return list<string>
     */
    public static function shopPreviews(int $sellerId, int $limit = 3): array
    {
        return array_values(Product::query()
            ->published()
            ->where('seller_id', $sellerId)
            ->whereHas('primaryImage')
            ->with('primaryImage')
            ->latest()
            ->limit($limit)
            ->get()
            ->map(fn (Product $product): ?string => $product->primaryImage?->thumbnailUrl())
            ->filter()
            ->all());
    }

    /**
     * Running campaigns that still have something to show, ending soonest
     * first, as homepage cards.
     *
     * @return list<array<string, mixed>>
     */
    public static function runningCampaigns(int $limit): array
    {
        $campaigns = Campaign::query()
            ->running()
            ->with(['seller.sellerProfile', 'products' => fn ($query) => $query->published()->with('primaryImage')])
            // Campaigns staff chose to feature come first, in their order.
            ->orderByRaw('featured_position IS NULL')
            ->orderBy('featured_position')
            ->orderBy('ends_on')
            ->orderBy('id')
            ->get();
        $cards = [];

        foreach ($campaigns as $campaign) {
            if ($campaign->products->isEmpty()) {
                continue;
            }

            $discounts = $campaign->products->map(fn (Product $product): int => $product->discountPercent() ?? 0);
            $cards[] = [
                ...self::campaign($campaign),
                'productCount' => $campaign->products->count(),
                'bestDiscount' => $discounts->max() ?: null,
                'previews' => $campaign->products
                    ->map(fn (Product $product): ?string => $product->primaryImage?->thumbnailUrl())
                    ->filter()
                    ->take(3)
                    ->values()
                    ->all(),
            ];

            if (count($cards) === $limit) {
                break;
            }
        }

        return $cards;
    }

    /** @return array<string, mixed> */
    public static function campaign(Campaign $campaign): array
    {
        $profile = $campaign->seller->sellerProfile;

        return [
            'id' => $campaign->id,
            'title' => $campaign->title,
            'occasion' => $campaign->occasion,
            'occasionLabel' => $campaign->occasionLabel(),
            'description' => $campaign->description,
            'startsOn' => $campaign->starts_on->toDateString(),
            'endsOn' => $campaign->ends_on->toDateString(),
            'shopId' => $campaign->seller_id,
            'shopName' => $profile->business_name ?? $campaign->seller->name,
            'shopVerified' => (bool) ($profile->is_verified ?? false),
        ];
    }

    /**
     * Categories as a big card holding up to four of their types, each with
     * the photo of its newest product, e.g. Fashion: Dresses, Shoes, Bags
     * and Suits. Categories with fewer than two such types are left out.
     *
     * @return list<array{id: string, name: string, tiles: list<array{name: string, image: string, href: string}>}>
     */
    public static function categoryGroups(): array
    {
        $rows = Product::query()
            ->published()
            ->whereNotNull('subcategory')
            ->whereHas('primaryImage')
            ->selectRaw('category, subcategory, max(products.id) as newest, count(*) as total')
            ->groupBy('category', 'subcategory')
            ->toBase()
            ->get();
        $images = Product::query()
            ->whereIn('id', $rows->pluck('newest'))
            ->with('primaryImage')
            ->get()
            ->mapWithKeys(fn (Product $product): array => [$product->id => $product->primaryImage?->thumbnailUrl()]);
        $groups = [];

        foreach (self::categories() as $category) {
            $tiles = [];

            foreach ($rows->where('category', $category['id'])->sortByDesc('total') as $row) {
                $image = $images[(int) $row->newest] ?? null;

                if (is_string($image) && count($tiles) < 4) {
                    $tiles[] = [
                        'name' => (string) $row->subcategory,
                        'image' => $image,
                        'href' => '/category/'.$category['id'].'?subcategory='.rawurlencode((string) $row->subcategory),
                    ];
                }
            }

            if (count($tiles) >= 2) {
                $groups[] = ['id' => $category['id'], 'name' => $category['name'], 'tiles' => $tiles];
            }
        }

        // Fullest cards first.
        usort($groups, fn (array $a, array $b): int => count($b['tiles']) <=> count($a['tiles']));

        return $groups;
    }

    /** @return array<string, mixed> */
    public static function request(SourcingRequest $request): array
    {
        return [
            'id' => $request->id,
            'title' => $request->title,
            'category' => self::categoryName($request->category),
            'categoryId' => $request->category,
            'description' => $request->description,
            'quantity' => $request->quantity,
            'budgetMin' => (float) $request->budget_min,
            'budgetMax' => (float) $request->budget_max,
            'subcategory' => $request->subcategory,
            'status' => $request->effectiveStatus(),
            'statusLabel' => RequestStatus::tryFrom($request->effectiveStatus())?->label() ?? Str::headline($request->effectiveStatus()),
            // Only a first name is ever public; contact details and addresses never are.
            'buyerName' => Str::before(trim((string) $request->buyer->name), ' '),
            'offersCount' => (int) $request->getAttribute('offers_count'),
            'image' => $request->relationLoaded('images') ? $request->images->first()?->thumbnailUrl() : null,
            'expiresAt' => $request->expires_at?->toDateString(),
            'createdAt' => $request->created_at?->toDateString(),
        ];
    }

    /**
     * Every detail a seller can set, with its options, for forms and labels.
     *
     * @return array<string, array{label: string, multiple: bool, options: array<string, string>|null}>
     */
    public static function detailDefinitions(): array
    {
        return config('catalog.details');
    }

    /**
     * A product's details as readable rows, e.g. ['label' => 'Material', 'value' => 'Cotton, Linen'].
     *
     * @return list<array{label: string, value: string}>
     */
    public static function detailRows(Product $product): array
    {
        $rows = [];

        foreach ($product->detailValues() as $name => $values) {
            $config = config("catalog.details.{$name}");

            if ($config === null) {
                continue;
            }

            $labels = array_map(fn (string $value): string => $config['options'][$value] ?? $value, $values);

            // A brand typed one letter wrong is shown as the product's own name spells it.
            if ($name === 'brand' && count($labels) === 1) {
                $labels = [ProductSeo::correctedBrand($product) ?? $labels[0]];
            }

            $rows[] = ['label' => $config['label'], 'value' => implode(', ', $labels)];
        }

        return $rows;
    }

    /**
     * Measurements the supplier filled in, as label and value. Nothing is invented: an empty field is left out.
     *
     * @return list<array{label: string, value: string}>
     */
    public static function specificationRows(Product $product): array
    {
        $number = fn (mixed $value): string => rtrim(rtrim(number_format((float) $value, 3, '.', ''), '0'), '.');
        $rows = [];

        if ($product->weight_kg !== null) {
            $rows[] = ['label' => 'Weight', 'value' => $number($product->weight_kg).' kg'];
        }

        if ($product->length_cm !== null && $product->width_cm !== null && $product->height_cm !== null) {
            $rows[] = ['label' => 'Size (L × W × H)', 'value' => $number($product->length_cm).' × '.$number($product->width_cm).' × '.$number($product->height_cm).' cm'];
        }

        return $rows;
    }

    public static function categoryName(?string $id): ?string
    {
        return $id === null ? null : (config("catalog.categories.{$id}.name") ?? ucfirst($id));
    }

    /** @return list<array{id: string, name: string, subcategories: list<string>, details: list<string>}> */
    public static function categories(): array
    {
        /** @var array<string, array{name: string, subcategories: list<string>, details?: list<string>}> $configured */
        $configured = config('catalog.categories');
        $categories = [];

        foreach ($configured as $id => $category) {
            $categories[] = [
                'id' => $id,
                'name' => $category['name'],
                'subcategories' => $category['subcategories'],
                'details' => $category['details'] ?? [],
            ];
        }

        return $categories;
    }
}
