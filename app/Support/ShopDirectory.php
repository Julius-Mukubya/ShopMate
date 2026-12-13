<?php

namespace App\Support;

use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\SellerProfile;
use App\Services\ContentService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

/**
 * The "Shops and suppliers" page: filters read from the URL, the shop list
 * they select, and what each shop card shows.
 */
class ShopDirectory
{
    /** Category buttons, in the order shown. */
    public const CATEGORIES = [
        'fashion', 'groceries', 'gadget', 'skincare', 'home-living',
        'agri-farm', 'tools-hardware', 'books-stationery', 'hobbies',
    ];

    public const LOCATIONS = ['Kampala', 'Entebbe', 'Jinja', 'Gulu', 'Mbarara', 'Masaka', 'Mukono'];

    public const SORTS = ['popular', 'rated', 'newest', 'products'];

    /** Shops with fewer products than this are listed after the others. */
    public const FULL_SHOP = 3;

    public function __construct(
        public readonly string $search = '',
        public readonly string $category = '',
        public readonly string $location = '',
        public readonly bool $verified = false,
        public readonly bool $brokers = false,
        public readonly string $sort = 'popular',
    ) {}

    public static function fromRequest(Request $request): self
    {
        $text = fn (string $key): string => is_string($request->query($key)) ? trim($request->query($key)) : '';
        $pick = fn (string $value, array $allowed, string $default = ''): string => in_array($value, $allowed, true) ? $value : $default;

        return new self(
            search: mb_substr($text('search'), 0, 100),
            category: $pick($text('category'), self::CATEGORIES),
            location: $pick($text('location'), self::LOCATIONS),
            verified: $request->boolean('verified'),
            brokers: $request->boolean('brokers'),
            sort: $pick($text('sort'), self::SORTS, 'popular'),
        );
    }

    public function isFiltered(): bool
    {
        return $this->search !== '' || $this->category !== '' || $this->location !== ''
            || $this->verified || $this->brokers;
    }

    /** @return array<string, string|bool> */
    public function toArray(): array
    {
        return [
            'search' => $this->search,
            'category' => $this->category,
            'location' => $this->location,
            'verified' => $this->verified,
            'brokers' => $this->brokers,
            'sort' => $this->sort,
        ];
    }

    /**
     * Shops with their product count, average rating and number of reviews
     * across their published products.
     *
     * @return Builder<SellerProfile>
     */
    public static function query(): Builder
    {
        $reviews = fn () => ProductReview::query()
            ->join('products', 'products.id', '=', 'product_reviews.product_id')
            ->whereColumn('products.seller_id', 'seller_profiles.user_id')
            ->where('product_reviews.status', 'published')
            ->where('products.status', ProductStatus::Approved)
            ->where('products.visibility', 'public')
            ->whereNull('products.archived_at');

        return Catalog::shops()->addSelect([
            'rating_avg' => $reviews()->selectRaw('avg(product_reviews.rating)'),
            'review_count' => $reviews()->selectRaw('count(*)'),
        ]);
    }

    /** @return Builder<SellerProfile> */
    public function results(): Builder
    {
        $query = self::query()
            ->when($this->category !== '', fn ($q) => $q->where('seller_profiles.category', $this->category))
            ->when($this->location !== '', fn ($q) => $q->whereRaw('LOWER(seller_profiles.location) LIKE ?', ['%'.mb_strtolower($this->location).'%']))
            ->when($this->verified, fn ($q) => $q->where('seller_profiles.is_verified', true))
            ->when($this->brokers, fn ($q) => $q->where('seller_profiles.is_accepting_brokers', true))
            ->when($this->search !== '', function ($q) {
                $like = '%'.mb_strtolower($this->search).'%';
                $q->where(fn ($inner) => $inner
                    ->whereRaw('LOWER(seller_profiles.business_name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(seller_profiles.description) LIKE ?', [$like]));
            })
            // Shops with only a product or two go last, whatever the sort.
            ->addSelect(['few_products' => Product::query()
                ->published()
                ->selectRaw('case when count(*) < '.self::FULL_SHOP.' then 1 else 0 end')
                ->whereColumn('products.seller_id', 'seller_profiles.user_id')])
            ->orderBy('few_products');

        match ($this->sort) {
            'rated' => $query->orderByRaw('rating_avg IS NULL')->orderByDesc('rating_avg')->orderByDesc('review_count'),
            'newest' => $query->orderByDesc('seller_profiles.created_at'),
            'products' => $query->orderByDesc('products_count'),
            default => $query->orderByDesc('review_count')->orderByDesc('products_count'),
        };

        return $query->orderBy('seller_profiles.id');
    }

    /**
     * Verified shops with a full range and the best reviews.
     *
     * @return list<array<string, mixed>>
     */
    public static function featured(int $limit = 3): array
    {
        // Shops staff chose come first, in their order (only open shops with something to show); the best reviewed fill the rest.
        $chosen = app(ContentService::class)->featuredShopIds($limit);
        $picked = $chosen === [] ? collect() : self::query()->whereIn('seller_profiles.id', $chosen)->get()->keyBy('id');
        $cards = array_values(array_filter(array_map(
            fn (int $id): ?array => $picked->has($id) ? self::card($picked->get($id)) : null,
            $chosen,
        )));

        if (count($cards) >= $limit) {
            return $cards;
        }

        $rest = self::query()
            ->where('seller_profiles.is_verified', true)
            ->whereNotIn('seller_profiles.id', $chosen === [] ? [0] : $chosen)
            ->whereRaw("(select count(*) from products where products.seller_id = seller_profiles.user_id and products.status = ? and products.visibility = 'public' and products.archived_at is null) >= ?", [ProductStatus::Approved->value, self::FULL_SHOP])
            ->orderByRaw('rating_avg IS NULL')
            ->orderByDesc('rating_avg')
            ->orderByDesc('review_count')
            ->limit($limit - count($cards))
            ->get()
            ->map(fn (SellerProfile $profile): array => self::card($profile))
            ->all();

        return [...$cards, ...$rest];
    }

    /**
     * Shops that joined most recently and have something to show.
     *
     * @return list<array<string, mixed>>
     */
    public static function newest(int $limit = 8): array
    {
        return array_values(self::query()
            ->whereRaw("(select count(*) from products where products.seller_id = seller_profiles.user_id and products.status = ? and products.visibility = 'public' and products.archived_at is null) > 0", [ProductStatus::Approved->value])
            ->orderByDesc('seller_profiles.created_at')
            ->orderByDesc('seller_profiles.id')
            ->limit($limit)
            ->get()
            ->map(fn (SellerProfile $profile): array => self::card($profile))
            ->all());
    }

    /**
     * What a shop card shows: the shop, its rating, three newest products with
     * prices, and a cover photo from another of its products when it has one.
     *
     * @return array<string, mixed>
     */
    public static function card(SellerProfile $profile): array
    {
        $products = Product::query()
            ->published()
            ->where('seller_id', $profile->user_id)
            ->whereHas('primaryImage')
            ->with('primaryImage')
            ->latest()
            ->orderByDesc('id')
            ->get(['id', 'name', 'price', 'created_at']);
        $rating = $profile->getAttribute('rating_avg');
        $description = trim((string) $profile->description);

        return [
            ...Catalog::shop($profile),
            'rating' => $rating === null ? null : round((float) $rating, 1),
            'reviewCount' => (int) $profile->getAttribute('review_count'),
            'tagline' => $description === '' ? null : mb_strimwidth(strtok($description, "\n") ?: $description, 0, 110, '…'),
            'joined' => $profile->created_at?->toDateString(),
            'products' => $products->take(3)->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'price' => (float) $product->price,
                'image' => $product->primaryImage?->thumbnailUrl(),
            ])->values()->all(),
            // The oldest product beyond the three shown, so it is not repeated.
            'cover' => $products->count() > 3 ? $products->last()?->primaryImage?->url() : null,
        ];
    }
}
