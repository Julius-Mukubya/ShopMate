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
        $brand = self::brand($product);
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

    /** Words a seller types when there is no brand. They say nothing about the product, so they are not a brand. */
    private const NO_BRAND = ['generic', 'unbranded', 'no brand', 'nobrand', 'none', 'n/a', 'na', 'other', 'others', 'various', 'unknown', '-'];

    /**
     * The brand as recorded, with an obvious typing slip put right: when the product's own name spells a word that is
     * one or two letters away from the recorded brand ("Hicense" against "Hisense 55 inch TV"), the name's spelling is used.
     * Nothing is invented: a brand that matches no word in the name is returned exactly as recorded.
     */
    public static function correctedBrand(Product $product): ?string
    {
        $brand = self::detail($product, 'brand');

        if ($brand === null) {
            return null;
        }

        $lower = Str::lower($brand);

        foreach (preg_split('/[^\p{L}\p{N}\']+/u', (string) $product->name, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $word) {
            $near = Str::lower($word);

            if ($near !== $lower && mb_strlen($near) >= 4 && abs(mb_strlen($near) - mb_strlen($lower)) <= 1 && levenshtein($near, $lower) <= 2) {
                return $word;
            }
        }

        return $brand;
    }

    /** The brand for search engines: corrected, and absent when the seller wrote a placeholder. */
    public static function brand(Product $product): ?string
    {
        $brand = self::correctedBrand($product);

        return $brand === null || in_array(Str::lower($brand), self::NO_BRAND, true) ? null : $brand;
    }

    /**
     * Whole sentences from a product's own text, in their order. Each is kept complete; a sentence with no closing mark gets one.
     *
     * @return list<string>
     */
    public static function sentences(string $text): array
    {
        $text = trim((string) preg_replace('/\s+/u', ' ', strip_tags($text)));
        $parts = preg_split('/(?<=[.!?])\s+(?=[\p{Lu}\p{N}"\'“(])/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return array_map(fn (string $part): string => preg_match('/[.!?]["”)]?$/u', $part) === 1 ? $part : $part.'.', $parts);
    }

    /**
     * A description that never stops mid-sentence: the lead, then as many whole sentences of the seller's own text as
     * fit, then price and stock, the shop and the category as far as they fit. When even the first sentence is too long
     * it is left out; shortening it would change what the seller wrote.
     *
     * @param  list<string>  $about
     * @param  list<string>  $facts  price and stock first, then shop, then category
     */
    public static function compose(string $lead, array $about, array $facts, int $limit = 160): string
    {
        $price = array_shift($facts);
        $build = function (int $room) use ($lead, $about, $price, $facts): string {
            // The price is kept for a shopper; the seller's sentences use what is left.
            $reserve = $price === null ? 0 : mb_strlen($price) + 1;
            $text = $lead;

            foreach ($about as $sentence) {
                if (mb_strlen($text.' '.$sentence) + $reserve > $room) {
                    break;
                }

                $text .= ' '.$sentence;
            }

            $text .= $price === null ? '' : ' '.$price;

            foreach ($facts as $fact) {
                if (mb_strlen($text.' '.$fact) <= $room) {
                    $text .= ' '.$fact;
                }
            }

            return $text;
        };

        $text = $build($limit);

        // The seller's first sentence did not fit: allow a little more room rather than drop what they wrote.
        if ($about !== [] && ! str_contains($text, $about[0])) {
            $longer = $build($limit + 40);

            return str_contains($longer, $about[0]) ? $longer : $text;
        }

        return $text;
    }

    public static function describe(Seo $seo, Product $product, bool $listing = false): void
    {
        $card = Catalog::card($product);
        $category = Catalog::categoryName($product->category);
        $shop = (string) ($card['seller'] ?? '');
        $brand = self::brand($product);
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

        // Real facts only, each added whole and only if it fits.
        $lead = "Buy {$name}".($brand !== null && ! Str::contains(Str::lower($name), Str::lower($brand)) ? " by {$brand}" : '').' online in Uganda.';
        $source = trim((string) ($product->short_description ?: $product->description));
        $facts = [($card['priceVaries'] ? 'From ' : '').$price.($card['inStock'] ? ', in stock' : ', currently out of stock').'.'];

        if ($shop !== '') {
            $facts[] = "Sold by {$shop}".($mark !== '' ? " (listing{$mark})" : '').'.';
        }

        if ($category !== null) {
            $facts[] = "Category: {$category}.";
        }

        $description = self::compose($lead, self::sentences($source), $facts);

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
     * What visitors without JavaScript, and crawlers that do not run it, can read. It repeats the page's visible facts
     * (nothing is added): the description, the details and measurements the seller recorded, the options, and the way
     * back to the category and the shop.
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

        // The seller's own words, whole paragraphs, cut only between sentences.
        $text = '';

        foreach (self::sentences(str_replace(["\r\n", "\n"], ' ', trim((string) $product->description))) as $sentence) {
            if (mb_strlen($text.' '.$sentence) > 1500) {
                break;
            }

            $text .= ($text === '' ? '' : ' ').$sentence;
        }

        if ($text !== '') {
            $html .= '<h2>About this product</h2><p>'.$e($text).'</p>';
        }

        $rows = [...Catalog::detailRows($product), ...Catalog::specificationRows($product)];

        if ($rows !== []) {
            $html .= '<h2>Details</h2><ul>'.implode('', array_map(fn (array $row): string => '<li>'.$e($row['label']).': '.$e($row['value']).'</li>', $rows)).'</ul>';
        }

        $options = $product->variants->whereNull('archived_at')->map(fn ($variant): string => $variant->label())->filter()->values();

        if ($options->isNotEmpty()) {
            $html .= '<h2>Options</h2><ul>'.$options->map(fn (string $label): string => '<li>'.$e($label).'</li>')->implode('').'</ul>';
        }

        if ($category !== null) {
            $html .= '<p>Category: <a href="'.$e(Seo::url(CategorySeo::path($product->category))).'">'.$e($category).'</a>';

            if ($product->subcategory && CategorySeo::subcategoryPath($product->category, (string) $product->subcategory) !== null) {
                $html .= ' / <a href="'.$e(Seo::url((string) CategorySeo::subcategoryPath($product->category, (string) $product->subcategory))).'">'.$e((string) $product->subcategory).'</a>';
            }

            $html .= '</p>';
        }

        if ($shop !== '') {
            $html .= '<p>Sold by <a href="'.$e(Seo::url('/suppliers/'.$product->seller_id)).'">'.$e($shop).'</a></p>';
        }

        $related = Product::query()->published()->where('category', $product->category)->whereKeyNot($product->id)->latest('id')->limit(4)->get(['id', 'name']);

        if ($related->isNotEmpty()) {
            $html .= '<h2>More in '.$e($category ?? 'this category').'</h2><ul>'.$related->map(fn (Product $item): string => '<li><a href="'.$e(Seo::url(self::path($item))).'">'.$e($item->name).'</a></li>')->implode('').'</ul>';
        }

        return $html.'<p><a href="'.$e(Seo::url('/')).'">'.Seo::brand().' home</a></p>';
    }
}
