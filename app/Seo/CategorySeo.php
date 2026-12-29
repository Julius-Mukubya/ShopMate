<?php

namespace App\Seo;

use App\Models\Product;
use App\Support\Catalog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Search information for the product lists: all products, each category and each type within it.
 *
 * Only addresses worth indexing are indexed. A list with no products, a sorted or filtered view and a search are not,
 * so the number of pages a search engine can find stays as small as the catalogue is.
 */
final class CategorySeo
{
    /** Listing views that only reorder or narrow what the clean page already shows. */
    private const VIEWS = ['q', 'search', 'category', 'subcategory', 'min', 'max', 'verified', 'deals', 'rating', 'sort', 'color', 'size'];

    public static function path(string $category): string
    {
        return '/category/'.$category;
    }

    /** @return array<string, string> slug => name */
    public static function subcategories(string $category): array
    {
        $names = (array) config("catalog.categories.{$category}.subcategories", []);
        $found = [];

        foreach ($names as $name) {
            $found[Str::slug((string) $name)] = (string) $name;
        }

        return $found;
    }

    public static function subcategoryPath(string $category, string $name): ?string
    {
        $slug = array_search($name, self::subcategories($category), true);

        return $slug === false ? null : self::path($category).'/'.$slug;
    }

    /** @return array<string, int> published products per category id, kept until the catalogue changes. */
    public static function counts(): array
    {
        return Cache::remember('seo:counts:'.Version::get(), 600, fn (): array => Product::query()->published()
            ->selectRaw('products.category as c, count(*) as n')->groupBy('products.category')->pluck('n', 'c')->map(fn ($n): int => (int) $n)->all());
    }

    /** @return array<string, int> published products per "category|subcategory". */
    public static function subCounts(): array
    {
        return Cache::remember('seo:subcounts:'.Version::get(), 600, fn (): array => Product::query()->published()->whereNotNull('products.subcategory')
            ->toBase()->selectRaw('products.category as c, products.subcategory as s, count(*) as n')->groupBy('products.category', 'products.subcategory')->get()
            ->mapWithKeys(fn (object $row): array => [$row->c.'|'.$row->s => (int) $row->n])->all());
    }

    /**
     * Whether a category earns an address in search: it has enough products to be a list worth browsing.
     * The bar is in config/seo.php, so it follows the catalogue without code changes.
     */
    public static function worthIndexing(string $category): bool
    {
        return (self::counts()[$category] ?? 0) >= (int) config('seo.listing.min_products', 2);
    }

    /**
     * A type is worth an address when it is a real list and a real subset: enough products, and fewer than its whole
     * category (a type that holds every product only repeats its category).
     */
    public static function typeWorthIndexing(string $category, string $type): bool
    {
        $count = self::subCounts()[$category.'|'.$type] ?? 0;

        return $count >= (int) config('seo.listing.min_products', 2) && $count < (self::counts()[$category] ?? 0);
    }

    /** What the products of a category or type really are; used for the descriptions, so two categories never read alike. */
    public static function facts(string $category, ?string $type = null): ListFacts
    {
        // Plain values are cached: cache stores do not give objects back.
        $data = Cache::remember('seo:facts:'.$category.'|'.$type.':'.Version::get(), 600, function () use ($category, $type): array {
            $query = Product::query()->published()->where('products.category', $category);

            if ($type !== null) {
                $query->where('products.subcategory', $type);
            }

            $rows = $query->orderByDesc('products.id')->get(['products.id', 'products.name', 'products.price']);
            $names = [];

            foreach ($rows->take(3) as $row) {
                $names[] = trim($row->name);
            }

            return ['count' => $rows->count(), 'min' => (float) ($rows->min('price') ?? 0), 'max' => (float) ($rows->max('price') ?? 0), 'names' => $names];
        });

        return new ListFacts((int) $data['count'], (float) $data['min'], (float) $data['max'], $data['names']);
    }

    /** "6 products from UGX 26,000 to UGX 560,000, including A, B and C" from the real catalogue. */
    private static function summary(string $category, ?string $type = null): string
    {
        $facts = self::facts($category, $type);

        if ($facts->count === 0) {
            return '';
        }

        $noun = $facts->count === 1 ? 'product' : 'products';
        $range = $facts->min === $facts->max
            ? 'at UGX '.number_format($facts->min)
            : 'from UGX '.number_format($facts->min).' to UGX '.number_format($facts->max);

        return "{$facts->count} {$noun} {$range}, including ".self::sentence($facts->names);
    }

    /** Whether the address carries anything but a page number. */
    public static function isView(Request $request): bool
    {
        foreach (self::VIEWS as $key) {
            if ($request->query($key) !== null && $request->query($key) !== '') {
                return true;
            }
        }

        return count(array_diff(array_keys($request->query()), ['page', 'subcategory'])) > 0;
    }

    public static function all(Seo $seo, Request $request, int $total): void
    {
        $page = max(1, $request->integer('page', 1));
        $view = self::isView($request);
        $title = 'Shop Online in Uganda: All Products'.($page > 1 ? " (Page {$page})" : '');
        $seo->page(Seo::title($title), 'Browse all products on '.Seo::brand().' and shop online in Uganda. Compare prices from independent shops and verified suppliers and order with delivery.', $view ? '/products' : '/products'.($page > 1 ? "?page={$page}" : ''))
            ->crumbs([['name' => 'Home', 'path' => '/'], ['name' => 'All products', 'path' => '/products']])
            ->indexable(! $view && $total >= (int) config('seo.listing.min_products', 2), ! $view)
            ->fallback('<h1>All products in Uganda</h1><p>Browse products from independent shops on '.Seo::brand().'.</p>'.self::links());
    }

    public static function category(Seo $seo, Request $request, string $id): void
    {
        $name = (string) Catalog::categoryName($id);
        $count = self::counts()[$id] ?? 0;
        $page = max(1, $request->integer('page', 1));
        $subcategory = $request->query('subcategory');
        $clean = is_string($subcategory) ? self::subcategoryPath($id, $subcategory) : null;
        $view = self::isView($request) && $clean === null;
        $subs = array_values(array_filter(self::subcategories($id), fn (string $sub): bool => (self::subCounts()[$id.'|'.$sub] ?? 0) > 0));
        $summary = self::summary($id);

        $description = "Shop {$name} online in Uganda on ".Seo::brand().($summary !== '' ? ": {$summary}." : '.')
            .($subs !== [] ? ' Types: '.self::sentence(array_slice($subs, 0, 5)).'.' : '');
        $canonical = $clean ?? self::path($id).($page > 1 && ! $view ? "?page={$page}" : '');

        $seo->page(Seo::title("{$name} Online in Uganda".($page > 1 ? " (Page {$page})" : '')), $description, $canonical)
            ->crumbs([['name' => 'Home', 'path' => '/'], ['name' => $name, 'path' => self::path($id)]])
            ->indexable(self::worthIndexing($id) && ! $view, ! $view)
            ->fallback('<h1>'.e($name).' in Uganda</h1><p>'.e(self::intro($id)).'</p>'.self::subLinks($id).self::productLinks($id).self::links());
    }

    public static function subcategory(Seo $seo, Request $request, string $id, string $sub): void
    {
        $name = (string) Catalog::categoryName($id);
        $count = self::subCounts()[$id.'|'.$sub] ?? 0;
        $page = max(1, $request->integer('page', 1));
        $view = count(array_diff(array_keys($request->query()), ['page', 'subcategory'])) > 0;
        $path = (string) self::subcategoryPath($id, $sub);

        $summary = self::summary($id, $sub);
        $description = "Find {$sub} for sale in Uganda on ".Seo::brand().($summary !== '' ? ": {$summary}." : '.')." Part of {$name}.";

        $seo->page(Seo::title("{$sub} for Sale in Uganda".($page > 1 ? " (Page {$page})" : '')), $description, $view ? $path : $path.($page > 1 ? "?page={$page}" : ''))
            ->crumbs([['name' => 'Home', 'path' => '/'], ['name' => $name, 'path' => self::path($id)], ['name' => $sub, 'path' => $path]])
            ->indexable(self::typeWorthIndexing($id, $sub) && ! $view, ! $view)
            ->fallback('<h1>'.e($sub).' for sale in Uganda</h1><p>'.e(self::intro($id, $sub)).' Part of <a href="'.e(Seo::url(self::path($id))).'">'.e($name).'</a>.</p>'.self::productLinks($id, $sub).self::links());
    }

    /** A short introduction made from what the category or type really holds, so no two read alike. */
    public static function intro(string $id, ?string $type = null): string
    {
        $name = $type ?? (string) Catalog::categoryName($id);
        $summary = self::summary($id, $type);
        $subs = $type !== null ? [] : array_filter(self::subcategories($id), fn (string $sub): bool => (self::subCounts()[$id.'|'.$sub] ?? 0) > 0);
        $subs = array_values($subs);
        $kinds = $subs === [] ? '' : ' You can browse '.self::sentence(array_slice($subs, 0, 6)).'.';

        return $summary === '' ? "{$name} on ".Seo::brand().' has no products listed yet.' : "{$name} on ".Seo::brand().': '.$summary.'.'.$kinds;
    }

    /** The products themselves, as real links, so a list leads on to every product on it. */
    private static function productLinks(string $id, ?string $type = null): string
    {
        $query = Product::query()->published()->where('products.category', $id);

        if ($type !== null) {
            $query->where('products.subcategory', $type);
        }

        $items = $query->orderByDesc('products.id')->limit(24)->get(['products.id', 'products.name', 'products.price'])
            ->map(fn (Product $product): string => '<li><a href="'.e(Seo::url(ProductSeo::path($product))).'">'.e($product->name).'</a> · UGX '.number_format((float) $product->price).'</li>')
            ->implode('');

        return $items === '' ? '' : '<h2>Products</h2><ul>'.$items.'</ul>';
    }

    /** @param  list<string>  $items */
    private static function sentence(array $items): string
    {
        $last = array_pop($items);

        return $items === [] ? (string) $last : implode(', ', $items).' and '.$last;
    }

    private static function subLinks(string $id): string
    {
        $links = '';

        foreach (self::subcategories($id) as $slug => $sub) {
            if ((self::subCounts()[$id.'|'.$sub] ?? 0) > 0) {
                $links .= '<li><a href="'.e(Seo::url(self::path($id).'/'.$slug)).'">'.e($sub).'</a></li>';
            }
        }

        return $links === '' ? '' : '<h2>Browse by type</h2><ul>'.$links.'</ul>';
    }

    /** The marketplace's categories, so every list leads to the others. */
    private static function links(): string
    {
        $links = '';

        foreach (Catalog::categories() as $category) {
            if ((self::counts()[$category['id']] ?? 0) > 0) {
                $links .= '<li><a href="'.e(Seo::url(self::path($category['id']))).'">'.e($category['name']).'</a></li>';
            }
        }

        return $links === '' ? '' : '<h2>Shop by category</h2><ul>'.$links.'</ul>';
    }
}
