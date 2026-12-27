<?php

namespace App\Support;

use App\Models\Product;
use App\Models\ProductDetail;
use App\Models\ProductVariant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * The shopper's filters on a product list, read from the URL, and the
 * options worth offering for the products in view.
 *
 * Lists use commas: ?material=cotton,kitenge&color=blue. Values inside one
 * filter widen the results (cotton OR kitenge); separate filters narrow them.
 */
class ProductFilters
{
    /** @var list<string> */
    /** 'recommended' is the marketplace ranking; the others are the shopper's own choice. */
    public const SORTS = ['recommended', 'newest', 'price-asc', 'price-desc', 'discount'];

    /**
     * @param  array<string, list<string>>  $details  Detail name => chosen values.
     * @param  list<string>  $colors
     * @param  list<string>  $sizes
     */
    private function __construct(
        public readonly ?string $categoryId,
        public readonly string $search,
        public readonly string $category,
        public readonly string $subcategory,
        public readonly string $min,
        public readonly string $max,
        public readonly bool $verified,
        public readonly bool $deals,
        public readonly int $rating,
        public readonly string $sort,
        public readonly array $details,
        public readonly array $colors,
        public readonly array $sizes,
    ) {}

    public static function fromRequest(Request $request, ?string $categoryId): self
    {
        $text = fn (string $key): string => is_string($request->query($key)) ? trim($request->query($key)) : '';
        $list = fn (string $key): array => array_values(array_unique(array_filter(
            array_map(fn (string $value): string => mb_substr(trim($value), 0, 80), explode(',', $text($key))),
            fn (string $value): bool => $value !== '',
        )));

        $category = $categoryId ?? $text('category');
        $details = [];

        foreach (self::detailNamesFor($category) as $name) {
            $allowed = config("catalog.details.{$name}.options");
            $values = $list($name);

            // Fixed lists only accept their own keys; brand accepts any text.
            if (is_array($allowed)) {
                $values = array_values(array_intersect($values, array_keys($allowed)));
            }

            if ($values !== []) {
                $details[$name] = $values;
            }
        }

        $rating = (int) $text('rating');

        return new self(
            categoryId: $categoryId,
            search: mb_substr($text('search'), 0, 100),
            category: $category,
            subcategory: $text('subcategory'),
            min: is_numeric($text('min')) ? $text('min') : '',
            max: is_numeric($text('max')) ? $text('max') : '',
            verified: $request->boolean('verified'),
            deals: $request->boolean('deals'),
            rating: in_array($rating, [3, 4], true) ? $rating : 0,
            sort: in_array($text('sort'), self::SORTS, true) ? $text('sort') : 'recommended',
            details: $details,
            colors: $category === '' ? [] : $list('color'),
            sizes: $category === '' ? [] : $list('size'),
        );
    }

    /** @return list<string> */
    public static function detailNamesFor(string $category): array
    {
        // Across all categories only the features (Made in Uganda, handmade) apply.
        return $category === '' ? ['feature'] : self::strings(config("catalog.categories.{$category}.details", []));
    }

    /**
     * Narrows a product query to these filters, without ordering it.
     *
     * @param  Builder<Product>  $query
     * @return Builder<Product>
     */
    public function scope(Builder $query): Builder
    {
        $this->applyScope($query);

        $query->when($this->subcategory !== '', fn ($q) => $q->where('products.subcategory', $this->subcategory));

        foreach ($this->details as $name => $values) {
            $query->whereHas('details', fn ($q) => $q->where('name', $name)->whereIn('value', $values));
        }

        $lower = fn (array $values): array => array_map('mb_strtolower', $values);

        $query
            ->when($this->colors !== [], fn ($q) => $q->whereHas('variants', fn ($v) => $v
                ->whereIn(DB::raw('LOWER(color)'), $lower($this->colors))))
            ->when($this->sizes !== [], fn ($q) => $q->whereHas('variants', fn ($v) => $v
                ->whereIn(DB::raw('LOWER(size)'), $lower($this->sizes))))
            ->when($this->verified, fn ($q) => $q->whereHas('seller.sellerProfile', fn ($p) => $p->where('is_verified', true)))
            ->when($this->deals, fn ($q) => $q->whereColumn('products.compare_at_price', '>', 'products.price'))
            ->when($this->rating > 0, fn ($q) => $q->whereRaw(
                "(select avg(rating) from product_reviews where product_reviews.product_id = products.id and product_reviews.status = 'published') >= ?",
                [$this->rating],
            ));

        return $query;
    }

    /**
     * Narrows a product query to these filters and orders it. For lists of
     * products themselves; the marketplace lists use scope() with Offers.
     *
     * @param  Builder<Product>  $query
     * @return Builder<Product>
     */
    public function apply(Builder $query): Builder
    {
        $base = clone $query;
        $this->scope($query);

        if ($this->search !== '' && ! (clone $query)->limit(1)->exists()) {
            $fuzzyIds = $this->fuzzyProductIds($base);
            if ($fuzzyIds !== []) {
                $query = $base
                    ->when($this->category !== '', fn ($q) => $q->where('products.category', $this->category))
                    ->when($this->min !== '', fn ($q) => $q->where('products.price', '>=', $this->min))
                    ->when($this->max !== '', fn ($q) => $q->where('products.price', '<=', $this->max))
                    ->whereIn('products.id', $fuzzyIds);
            }
        }

        match ($this->sort) {
            'price-asc' => $query->orderBy('products.price'),
            'price-desc' => $query->orderByDesc('products.price'),
            'discount' => $query->orderByRaw('(COALESCE(products.compare_at_price, products.price) - products.price) / products.price DESC'),
            'newest' => $query->latest('products.created_at'),
            default => $query
                ->orderByRaw('(CASE WHEN products.compare_at_price IS NOT NULL AND products.compare_at_price > products.price THEN 1 ELSE 0 END) DESC')
                ->latest('products.created_at'),
        };

        return $query;
    }

    /**
     * Fallback fuzzy match on product names when exact substring search yields no results.
     *
     * @param  Builder<Product>  $base
     * @return list<int>
     */
    private function fuzzyProductIds(Builder $base): array
    {
        $needle = mb_strtolower(trim($this->search));
        if (mb_strlen($needle) < 2) {
            return [];
        }

        $candidates = (clone $base)
            ->select(['products.id', 'products.name'])
            ->limit(500)
            ->get();

        $scored = [];
        foreach ($candidates as $candidate) {
            $haystack = mb_strtolower((string) $candidate->name);
            similar_text($needle, $haystack, $percent);

            $bestWordDistance = PHP_INT_MAX;
            $needleLen = mb_strlen($needle);
            foreach (preg_split('/\s+/', $haystack) ?: [] as $word) {
                if ($word !== '') {
                    $bestWordDistance = min($bestWordDistance, levenshtein($needle, $word));
                    if ($needleLen >= 5 && mb_strlen($word) > $needleLen) {
                        $bestWordDistance = min($bestWordDistance, levenshtein($needle, mb_substr($word, 0, $needleLen)));
                    }
                }
            }

            $maxDistance = $needleLen >= 6 ? 2 : 1;
            if ($percent >= 65.0 || $bestWordDistance <= $maxDistance) {
                $scored[(int) $candidate->id] = $percent - ($bestWordDistance * 10);
            }
        }

        arsort($scored);

        return array_slice(array_keys($scored), 0, 50);
    }

    /**
     * The part every filter option is counted within: category, search and
     * price. Choosing a colour does not hide the other colours.
     *
     * @param  Builder<Product>  $query
     */
    private function applyScope(Builder $query): void
    {
        $query
            ->when($this->category !== '', fn ($q) => $q->where('products.category', $this->category))
            ->when($this->min !== '', fn ($q) => $q->where('products.price', '>=', $this->min))
            ->when($this->max !== '', fn ($q) => $q->where('products.price', '<=', $this->max));

        if ($this->search !== '') {
            $like = '%'.mb_strtolower($this->search).'%';
            $query->where(fn ($q) => $q
                ->whereRaw('LOWER(products.name) LIKE ?', [$like])
                ->orWhereRaw('LOWER(products.description) LIKE ?', [$like])
                ->orWhereHas('details', fn ($d) => $d->where('name', 'brand')->whereRaw('LOWER(value) LIKE ?', [$like]))
                ->orWhereHas('seller.sellerProfile', fn ($p) => $p->whereRaw('LOWER(business_name) LIKE ?', [$like])));
        }
    }

    /**
     * Filter groups for the page, each with only the options that some
     * product in scope has.
     *
     * @return list<array{key: string, label: string, options: list<array{value: string, label: string, count: int}>}>
     */
    public function facets(): array
    {
        $scope = Product::query()->published();
        $this->applyScope($scope);
        $ids = (clone $scope)->select('products.id');

        $facets = [];

        if ($this->category === '') {
            $counts = $this->counts((clone $scope)->selectRaw('category as value, count(*) as total')->groupBy('category'));
            $options = [];

            foreach (Catalog::categories() as $category) {
                $options[] = self::option($category['id'], $category['name'], $counts[$category['id']] ?? 0);
            }

            $facets[] = $this->facet('category', 'Category', $options);
        } else {
            $counts = $this->counts((clone $scope)->whereNotNull('subcategory')
                ->selectRaw('subcategory as value, count(*) as total')->groupBy('subcategory'));
            $options = [];

            foreach (self::strings(config("catalog.categories.{$this->category}.subcategories", [])) as $name) {
                $options[] = self::option($name, $name, $counts[$name] ?? 0);
            }

            $facets[] = $this->facet('subcategory', 'Type', $options);
        }

        /** Detail name => value => number of products. */
        $found = [];

        foreach (ProductDetail::query()->whereIn('product_id', $ids)
            ->selectRaw('name, value, count(*) as total')->groupBy('name', 'value')->toBase()->get() as $row) {
            $found[(string) $row->name][(string) $row->value] = (int) $row->total;
        }

        foreach (self::detailNamesFor($this->category) as $name) {
            $label = config("catalog.details.{$name}.label");
            $choices = config("catalog.details.{$name}.options");
            $values = $found[$name] ?? [];
            $options = [];

            if (is_array($choices)) {
                foreach ($choices as $value => $text) {
                    $options[] = self::option((string) $value, (string) $text, $values[$value] ?? 0);
                }
            } else {
                // Free text such as brand: whatever sellers typed, A to Z.
                uksort($values, fn (int|string $a, int|string $b): int => strnatcasecmp((string) $a, (string) $b));

                foreach ($values as $value => $count) {
                    $options[] = self::option((string) $value, (string) $value, $count);
                }
            }

            $facets[] = $this->facet($name, is_string($label) ? $label : $name, $options);
        }

        // Colours and sizes only mean something within one category.
        foreach ($this->category === '' ? [] : ['color' => 'Colour', 'size' => 'Size'] as $column => $label) {
            $counts = $this->counts(ProductVariant::query()
                ->whereNull('archived_at')
                ->whereIn('product_id', $ids)
                ->whereNotNull($column)
                ->selectRaw("LOWER({$column}) as value, count(distinct product_id) as total")
                ->groupBy('value'));
            $options = [];

            foreach ($counts as $value => $count) {
                $options[] = self::option((string) $value, ucfirst((string) $value), $count);
            }

            $facets[] = $this->facet($column, $label, $options);
        }

        return $this->withoutEmpty($facets);
    }

    /**
     * Rows of "value" and "total" as value => count.
     *
     * @param  Builder<Product>|Builder<ProductVariant>  $query
     * @return array<string, int>
     */
    private function counts(Builder $query): array
    {
        $counts = [];

        foreach ($query->toBase()->get() as $row) {
            $counts[(string) $row->value] = (int) $row->total;
        }

        return $counts;
    }

    /** @return list<string> */
    private static function strings(mixed $value): array
    {
        return is_array($value) ? array_values(array_filter($value, 'is_string')) : [];
    }

    /** @return array{value: string, label: string, count: int} */
    private static function option(string $value, string $label, int $count): array
    {
        return ['value' => $value, 'label' => $label, 'count' => $count];
    }

    /**
     * @param  list<array{value: string, label: string, count: int}>  $options
     * @return array{key: string, label: string, options: list<array{value: string, label: string, count: int}>}
     */
    private function facet(string $key, string $label, array $options): array
    {
        return ['key' => $key, 'label' => $label, 'options' => $options];
    }

    /**
     * @param  list<array{key: string, label: string, options: list<array{value: string, label: string, count: int}>}>  $facets
     * @return list<array{key: string, label: string, options: list<array{value: string, label: string, count: int}>}>
     */
    private function withoutEmpty(array $facets): array
    {
        $result = [];

        foreach ($facets as $facet) {
            $facet['options'] = array_values(array_filter($facet['options'], fn (array $o): bool => $o['count'] > 0));

            if ($facet['options'] !== []) {
                $result[] = $facet;
            }
        }

        return $result;
    }

    /** @return array<string, mixed> What the page shows as the current filters. */
    public function toArray(): array
    {
        return [
            'search' => $this->search,
            'category' => $this->category,
            'subcategory' => $this->subcategory,
            'min' => $this->min,
            'max' => $this->max,
            'verified' => $this->verified,
            'deals' => $this->deals,
            'rating' => $this->rating,
            'sort' => $this->sort,
            'details' => (object) $this->details,
            'color' => $this->colors,
            'size' => $this->sizes,
        ];
    }
}
