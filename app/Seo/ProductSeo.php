<?php

namespace App\Seo;

use App\Models\Product;
use App\Models\ProductImage;
use App\Support\Catalog;
use Illuminate\Support\Str;

/**
 * Search and sharing information for one product, worked out from what the shop actually recorded. Nothing is made up:
 * a missing brand, rating, condition or identifier is left out, never filled in.
 */
final class ProductSeo
{
    /** The product's one public address: its number, which never changes, and a name that follows the product. */
    public static function path(Product $product): string
    {
        $slug = Str::limit(Str::slug($product->name), 80, '', true);

        return '/product/'.$product->id.($slug !== '' ? '-'.$slug : '');
    }

    /** @return list<ProductImage> Pictures anyone may fetch; photos of private request-only products are left out. */
    public static function pictures(Product $product): array
    {
        return array_values(array_filter($product->images->all(), fn (ProductImage $image): bool => ! $image->isPrivate()));
    }

    /** The words that describe the picture to someone who cannot see it, and to search engines. */
    public static function alt(Product $product, ?string $category = null): string
    {
        $category ??= Catalog::categoryName($product->category);
        $brand = self::detail($product, 'brand');
        $name = trim($product->name);

        return $brand !== null && ! Str::contains(Str::lower($name), Str::lower($brand))
            ? "{$brand} {$name}".($category ? ", {$category}" : '')
            : $name.($category ? ", {$category}" : '');
    }

    public static function detail(Product $product, string $name): ?string
    {
        $value = $product->details->firstWhere('name', $name)?->value;

        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }

    public static function describe(Seo $seo, Product $product, bool $listing = false): void
    {
        $card = Catalog::card($product);
        $category = Catalog::categoryName($product->category);
        $shop = (string) ($card['seller'] ?? '');
        $brand = self::detail($product, 'brand');
        $condition = self::detail($product, 'condition');
        $pictures = self::pictures($product);
        $path = self::path($product);
        $name = trim($product->name);
        $price = 'UGX '.number_format((float) $card['price']);

        // Another listing may share this name; the shop then tells them apart, and the number if that is not enough.
        $twin = Product::query()->published()->whereKeyNot($product->id)->whereRaw('lower(name) = ?', [Str::lower($name)]);
        $tail = ' | '.Seo::brand();
        $label = ' - Buy Online in Uganda';
        $mark = '';

        if ($twin->exists()) {
            $label = $shop !== '' ? " - {$shop}" : '';
            $mark = (clone $twin)->whereHas('seller.sellerProfile', fn ($q) => $q->where('business_name', $shop))->exists() ? " #{$product->id}" : '';
        }

        // The whole title stays within 70 characters; a long name is shortened, never the qualifier or the brand.
        $room = 70 - mb_strlen($tail) - mb_strlen($label) - mb_strlen($mark);

        if ($room < 20) {
            $label = '';
            $room = 70 - mb_strlen($tail) - mb_strlen($mark);
        }

        $title = Str::limit($name, $room, '', true).$label.$mark.$tail;

        // Real facts first, in the order a shopper cares about; each is added only if it is known and fits.
        $parts = ["Buy {$name}".($brand !== null && ! Str::contains(Str::lower($name), Str::lower($brand)) ? " by {$brand}" : '').' online in Uganda on '.Seo::brand().'.'];
        $about = trim((string) ($product->short_description ?: Str::before((string) $product->description, "\n")));
        $about = trim((string) preg_replace('/\s+/', ' ', $about));

        if (mb_strlen($about) > 90) {
            // End on a full sentence when one fits, otherwise at a word with an ellipsis; never mid-sentence without a sign.
            $head = mb_substr($about, 0, 90);
            $stop = max((int) mb_strrpos($head, '. '), (int) mb_strrpos($head, '! '), (int) mb_strrpos($head, '? '));
            $about = $stop >= 30 ? mb_substr($head, 0, $stop + 1) : rtrim((string) Str::of($about)->limit(88, '', true), ' ,.;:-').'…';
        }

        if ($about !== '') {
            $parts[] = rtrim($about, '.').'.';
        }

        $parts[] = ($card['priceVaries'] ? 'From ' : '').$price.($card['inStock'] ? ', in stock' : ', currently out of stock').'.';

        if ($shop !== '') {
            $parts[] = "Sold by {$shop}".($mark !== '' ? " (listing{$mark})" : '').'.';
        }

        if ($category !== null) {
            $parts[] = "Category: {$category}.";
        }

        $description = '';

        foreach ($parts as $part) {
            if (mb_strlen($description.' '.$part) <= 158) {
                $description = trim($description.' '.$part);
            }
        }

        $first = $pictures[0] ?? null;
        $alt = self::alt($product, $category);

        $seo->page($title, $description, $listing ? $path : $path, 'product')
            ->image($first?->url(), $alt)
            ->preload($first?->url())
            ->og('product:price:amount', number_format((float) $card['price'], 2, '.', ''))
            ->og('product:price:currency', 'UGX')
            ->og('product:availability', $card['inStock'] ? 'in stock' : 'out of stock')
            ->crumbs(self::crumbs($product, $category, $path, $name))
            ->data(self::schema($product, $card, $description, $pictures, $brand, $condition, $category, $path))
            ->fallback(self::html($product, $card, $category, $shop, $path, $first?->url(), $alt));
    }

    /** @return list<array{name: string, path: string}> */
    private static function crumbs(Product $product, ?string $category, string $path, string $name): array
    {
        $crumbs = [['name' => 'Home', 'path' => '/']];

        if ($category !== null) {
            $crumbs[] = ['name' => $category, 'path' => CategorySeo::path($product->category)];

            if ($product->subcategory && CategorySeo::subcategoryPath($product->category, (string) $product->subcategory) !== null) {
                $crumbs[] = ['name' => (string) $product->subcategory, 'path' => (string) CategorySeo::subcategoryPath($product->category, (string) $product->subcategory)];
            }
        }

        $crumbs[] = ['name' => $name, 'path' => $path];

        return $crumbs;
    }

    /**
     * @param  array<string, mixed>  $card
     * @param  list<ProductImage>  $pictures
     * @return array<string, mixed>
     */
    private static function schema(Product $product, array $card, string $description, array $pictures, ?string $brand, ?string $condition, ?string $category, string $path): array
    {
        $low = $high = (float) $product->price;
        $seen = false;
        $count = 1;

        foreach ($product->variants as $variant) {
            $price = (float) ($variant->price ?? $product->price);
            $low = $seen ? min($low, $price) : $price;
            $high = $seen ? max($high, $price) : $price;
            $seen = true;
            $count = max(1, $product->variants->count());
        }

        $shop = (string) ($card['seller'] ?? '');
        $offer = [
            '@type' => $low === $high ? 'Offer' : 'AggregateOffer',
            'priceCurrency' => 'UGX',
            'availability' => $card['inStock'] ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            'url' => Seo::url($path),
        ];

        if ($low === $high) {
            $offer['price'] = number_format($low, 2, '.', '');
        } else {
            $offer += ['lowPrice' => number_format($low, 2, '.', ''), 'highPrice' => number_format($high, 2, '.', ''), 'offerCount' => $count];
        }

        if ($condition !== null && in_array($condition, ['new', 'used'], true)) {
            $offer['itemCondition'] = $condition === 'new' ? 'https://schema.org/NewCondition' : 'https://schema.org/UsedCondition';
        }

        if ($shop !== '') {
            $offer['seller'] = ['@type' => 'Organization', 'name' => $shop];
        }

        $node = array_filter([
            '@context' => 'https://schema.org', '@type' => 'Product', '@id' => Seo::url($path).'#product',
            'name' => $product->name,
            'description' => $description,
            'image' => array_map(fn (ProductImage $image): string => Seo::url($image->url()), array_slice($pictures, 0, 6)) ?: null,
            'sku' => $product->sku ?: null,
            'category' => $category,
            'brand' => $brand !== null ? ['@type' => 'Brand', 'name' => $brand] : null,
            'offers' => $offer,
        ], fn ($value): bool => $value !== null);

        // Only real, published reviews. With none there is no rating at all.
        if ((int) $product->getAttribute('reviews_count') > 0 && $product->getAttribute('reviews_avg_rating') !== null) {
            $node['aggregateRating'] = [
                '@type' => 'AggregateRating',
                'ratingValue' => round((float) $product->getAttribute('reviews_avg_rating'), 1),
                'reviewCount' => (int) $product->getAttribute('reviews_count'),
                'bestRating' => 5, 'worstRating' => 1,
            ];
        }

        return $node;
    }

    /**
     * What visitors without JavaScript, and crawlers that do not run it, can read. It repeats the page's visible facts.
     *
     * @param  array<string, mixed>  $card
     */
    private static function html(Product $product, array $card, ?string $category, string $shop, string $path, ?string $image, string $alt): string
    {
        $e = fn (?string $value): string => e((string) $value);
        $html = '<h1>'.$e($product->name).'</h1>';

        if ($image !== null) {
            $html .= '<p><img src="'.$e(Seo::url($image)).'" alt="'.$e($alt).'" width="480"></p>';
        }

        $html .= '<p>'.($card['priceVaries'] ? 'From ' : '').'UGX '.number_format((float) $card['price']).' · '.($card['inStock'] ? 'In stock' : 'Out of stock').'</p>';
        $html .= '<p>'.$e(Str::limit(trim((string) $product->description), 600, '…', true)).'</p>';

        if ($category !== null) {
            $html .= '<p>Category: <a href="'.$e(Seo::url(CategorySeo::path($product->category))).'">'.$e($category).'</a></p>';
        }

        if ($shop !== '') {
            $html .= '<p>Sold by <a href="'.$e(Seo::url('/suppliers/'.$product->seller_id)).'">'.$e($shop).'</a></p>';
        }

        return $html.'<p><a href="'.$e(Seo::url('/')).'">'.Seo::brand().' home</a></p>';
    }
}
