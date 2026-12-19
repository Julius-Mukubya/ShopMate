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
            ->indexable(! $view && $total > 0)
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
        $kinds = implode(', ', array_slice($subs, 0, 4));

        $description = "Shop {$name} online in Uganda on ".Seo::brand().'.'.($count > 0 ? " Browse {$count} ".($count === 1 ? 'product' : 'products') : ' Browse products')
            .($kinds !== '' ? ", including {$kinds}," : '').' from independent shops. Compare prices and order with delivery in Uganda.';
        $canonical = $clean ?? self::path($id).($page > 1 && ! $view ? "?page={$page}" : '');

        $seo->page(Seo::title("{$name} Online in Uganda".($page > 1 ? " (Page {$page})" : '')), $description, $canonical)
            ->crumbs([['name' => 'Home', 'path' => '/'], ['name' => $name, 'path' => self::path($id)]])
            ->indexable($count > 0 && ! $view)
            ->fallback('<h1>'.e($name).' in Uganda</h1><p>'.e(self::intro($id)).'</p>'.self::subLinks($id).self::links());
    }

    public static function subcategory(Seo $seo, Request $request, string $id, string $sub): void
    {
        $name = (string) Catalog::categoryName($id);
        $count = self::subCounts()[$id.'|'.$sub] ?? 0;
        $page = max(1, $request->integer('page', 1));
        $view = count(array_diff(array_keys($request->query()), ['page', 'subcategory'])) > 0;
        $path = (string) self::subcategoryPath($id, $sub);

        $description = "Find {$sub} for sale in Uganda on ".Seo::brand().". Browse {$count} ".($count === 1 ? 'listing' : 'listings')." in {$name} from independent shops, compare prices and order with delivery.";

        $seo->page(Seo::title("{$sub} for Sale in Uganda".($page > 1 ? " (Page {$page})" : '')), $description, $view ? $path : $path.($page > 1 ? "?page={$page}" : ''))
            ->crumbs([['name' => 'Home', 'path' => '/'], ['name' => $name, 'path' => self::path($id)], ['name' => $sub, 'path' => $path]])
            ->indexable($count > 0 && ! $view)
            ->fallback('<h1>'.e($sub).' for sale in Uganda</h1><p>Part of <a href="'.e(Seo::url(self::path($id))).'">'.e($name).'</a> on '.Seo::brand().'.</p>'.self::links());
    }

    /** A short introduction made from the category's real contents. */
    public static function intro(string $id): string
    {
        $name = (string) Catalog::categoryName($id);
        $subs = array_values(array_filter(self::subcategories($id), fn (string $sub): bool => (self::subCounts()[$id.'|'.$sub] ?? 0) > 0));
        $kinds = $subs === [] ? '' : ' You can browse '.self::sentence(array_slice($subs, 0, 6)).'.';

        return "Shop {$name} online in Uganda on ".Seo::brand().'. Independent shops and verified suppliers list their products here, with prices in Uganda shillings and delivery across Uganda.'.$kinds;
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
