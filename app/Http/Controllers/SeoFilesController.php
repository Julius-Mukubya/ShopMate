<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Seo\CategorySeo;
use App\Seo\ProductSeo;
use App\Seo\Seo;
use App\Seo\Version;
use App\Support\Catalog;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * robots.txt, the sitemaps and the product feed. All of them are built from the live catalogue, under the SEO marker,
 * so a product that is added, changed or taken down shows up or leaves at once and none of it is kept by hand.
 */
class SeoFilesController extends Controller
{
    public function robots(): Response
    {
        $rules = ['User-agent: *', 'Allow: /'];

        foreach ((array) config('seo.disallow') as $path) {
            $rules[] = 'Disallow: '.$path;
        }

        // A list that only reorders or narrows another is not worth crawling. The clean addresses are.
        foreach (['sort', 'q', 'search', 'min', 'max', 'verified', 'deals', 'rating', 'color', 'size', 'brokerListingId', 'reviews_sort', 'reviews_stars', 'reviews_page'] as $parameter) {
            $rules[] = "Disallow: /*?*{$parameter}=";
        }

        $rules[] = '';
        $rules[] = 'Sitemap: '.Seo::url('/sitemap.xml');

        return response(implode("\n", $rules)."\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8', 'Cache-Control' => 'public, max-age=3600']);
    }

    /** The index: one file for pages and categories, and one per block of products. */
    public function index(): Response
    {
        return $this->xml('index', function (): string {
            $pages = (int) ceil(max(1, $this->catalogue()->count()) / (int) config('seo.sitemap_chunk'));
            $files = [['loc' => Seo::url('/sitemaps/pages.xml'), 'lastmod' => null], ['loc' => Seo::url('/sitemaps/categories.xml'), 'lastmod' => null]];

            for ($i = 1; $i <= $pages; $i++) {
                $files[] = ['loc' => Seo::url("/sitemaps/products-{$i}.xml"), 'lastmod' => null];
            }

            $body = '';

            foreach ($files as $file) {
                $body .= '<sitemap><loc>'.e($file['loc']).'</loc></sitemap>';
            }

            return '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'.$body.'</sitemapindex>';
        });
    }

    public function pages(): Response
    {
        return $this->xml('pages', function (): string {
            $urls = [['/', null], ['/categories', null], ['/help', null]];
            $shops = Catalog::shops()->orderBy('user_id')->get()->filter(fn ($shop): bool => (int) $shop->getAttribute('products_count') > 0);

            // The all-products list and the shops list are offered once there is something on them.
            if ($this->catalogue()->count() >= (int) config('seo.listing.min_products', 2)) {
                $urls[] = ['/products', null];
            }

            if ($shops->isNotEmpty()) {
                $urls[] = ['/suppliers', null];
            }

            foreach ($shops as $shop) {
                $urls[] = ['/suppliers/'.$shop->user_id, $shop->updated_at];
            }

            return $this->urlset(array_map(fn (array $u): array => ['loc' => Seo::url($u[0]), 'lastmod' => $u[1]], $urls));
        });
    }

    public function categories(): Response
    {
        return $this->xml('categories', function (): string {
            $urls = [];
            $latest = Product::query()->published()->selectRaw('products.category as c, products.subcategory as s, max(coalesce(products.content_updated_at, products.updated_at)) as changed')
                ->groupBy('products.category', 'products.subcategory')->get();

            foreach (Catalog::categories() as $category) {
                $mine = $latest->where('c', $category['id']);

                // The same rule the category page uses to decide whether it is indexed.
                if ($mine->isEmpty() || ! CategorySeo::worthIndexing($category['id'])) {
                    continue;
                }

                $urls[] = ['loc' => Seo::url(CategorySeo::path($category['id'])), 'lastmod' => $mine->max('changed')];

                foreach (CategorySeo::subcategories($category['id']) as $slug => $name) {
                    $kind = $mine->where('s', $name);

                    if ($kind->isNotEmpty() && CategorySeo::typeWorthIndexing($category['id'], $name)) {
                        $urls[] = ['loc' => Seo::url(CategorySeo::path($category['id']).'/'.$slug), 'lastmod' => $kind->max('changed')];
                    }
                }
            }

            return $this->urlset($urls);
        });
    }

    public function products(int $page): Response
    {
        abort_if($page < 1, 404);

        return $this->xml("products-{$page}", function () use ($page): string {
            $chunk = (int) config('seo.sitemap_chunk');
            $rows = $this->catalogue()->with(['images', 'seller.sellerProfile'])->orderBy('products.id')->skip(($page - 1) * $chunk)->take($chunk)->get();
            abort_if($rows->isEmpty() && $page > 1, 404);

            $body = '';

            foreach ($rows as $product) {
                $body .= '<url><loc>'.e(Seo::url(ProductSeo::path($product))).'</loc><lastmod>'.$this->date($product->content_updated_at ?? $product->updated_at).'</lastmod>';

                foreach (array_slice(ProductSeo::pictures($product), 0, 5) as $image) {
                    $body .= '<image:image><image:loc>'.e(Seo::url($image->url())).'</image:loc></image:image>';
                }

                $body .= '</url>';
            }

            return '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">'.$body.'</urlset>';
        });
    }

    /** Google Merchant Center product feed (RSS 2.0 with Google's attributes). */
    public function feed(): Response
    {
        return $this->xml('merchant-feed', function (): string {
            $items = '';
            $query = $this->catalogue()->with(['images', 'details', 'seller.sellerProfile', 'variants'])->where('products.price', '>', 0)->whereHas('primaryImage')->orderBy('products.id');

            foreach ($query->cursor() as $product) {
                $card = Catalog::card($product);
                $picture = ProductSeo::pictures($product)[0] ?? null;

                if ($picture === null) {
                    continue;
                }

                $brand = ProductSeo::detail($product, 'brand');
                $condition = ProductSeo::detail($product, 'condition');
                $extra = '';

                foreach (array_slice(ProductSeo::pictures($product), 1, 10) as $image) {
                    $extra .= '<g:additional_image_link>'.e(Seo::url($image->url())).'</g:additional_image_link>';
                }

                $items .= '<item>'
                    .'<g:id>'.$product->id.'</g:id>'
                    .'<title>'.e(Str::limit($product->name, 150, '', true)).'</title>'
                    .'<description>'.e(Str::limit(trim((string) preg_replace('/\s+/', ' ', strip_tags((string) ($product->description ?: $product->name)))), 4900, '', true)).'</description>'
                    .'<link>'.e(Seo::url(ProductSeo::path($product))).'</link>'
                    .'<g:image_link>'.e(Seo::url($picture->url())).'</g:image_link>'.$extra
                    .'<g:availability>'.($card['inStock'] ? 'in_stock' : 'out_of_stock').'</g:availability>'
                    .'<g:price>'.number_format((float) $card['price'], 2, '.', '').' UGX</g:price>'
                    .($product->compare_at_price !== null && (float) $product->compare_at_price > (float) $product->price ? '<g:sale_price>'.number_format((float) $product->price, 2, '.', '').' UGX</g:sale_price>' : '')
                    .($brand !== null ? '<g:brand>'.e($brand).'</g:brand>' : '')
                    .($condition === 'used' ? '<g:condition>used</g:condition>' : ($condition === 'new' ? '<g:condition>new</g:condition>' : ''))
                    .($product->sku ? '<g:mpn>'.e($product->sku).'</g:mpn>' : '')
                    // No brand and no product code recorded: say so rather than invent one.
                    .($brand === null && ! $product->sku ? '<g:identifier_exists>no</g:identifier_exists>' : '')
                    .'<g:product_type>'.e(implode(' > ', array_filter([Catalog::categoryName($product->category), $product->subcategory]))).'</g:product_type>'
                    .'</item>';
            }

            return '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>'
                .'<title>'.Seo::brand().'</title><link>'.e(Seo::url('/')).'</link><description>Products on '.Seo::brand().'</description>'.$items.'</channel></rss>';
        }, 'application/xml');
    }

    /** @return Builder<Product> Products a search engine may be shown: public, approved, not archived, from a shop that may sell. */
    private function catalogue(): Builder
    {
        return Product::query()->published();
    }

    /** @param  list<array{loc: string, lastmod: mixed}>  $urls */
    private function urlset(array $urls): string
    {
        $body = '';

        foreach ($urls as $url) {
            $body .= '<url><loc>'.e($url['loc']).'</loc>'.($url['lastmod'] !== null ? '<lastmod>'.$this->date($url['lastmod']).'</lastmod>' : '').'</url>';
        }

        return '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'.$body.'</urlset>';
    }

    private function date(mixed $value): string
    {
        return CarbonImmutable::parse($value)->utc()->format('Y-m-d\TH:i:sP');
    }

    /** @param  \Closure(): string  $build */
    private function xml(string $name, \Closure $build, string $type = 'application/xml'): Response
    {
        $xml = Cache::remember('seo:xml:'.$name.':'.Version::get(), (int) config('seo.cache_seconds'), $build);

        return response($xml, 200, ['Content-Type' => $type.'; charset=UTF-8', 'Cache-Control' => 'public, max-age=600']);
    }
}
