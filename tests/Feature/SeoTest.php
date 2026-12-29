<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\User;
use App\Seo\ProductSeo;
use App\Seo\Version;
use App\Services\ReviewService;
use App\Support\HelpContent;
use DOMDocument;
use DOMXPath;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** What search engines and social networks read: the HTML head, structured data, sitemaps, robots and redirects. */
class SeoTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    protected function site(string $path = ''): string
    {
        return config('seo.site_url').$path;
    }

    protected function dom(TestResponse $response): DOMXPath
    {
        $dom = new DOMDocument;
        libxml_use_internal_errors(true);
        $dom->loadHTML('<?xml encoding="utf-8"?>'.$response->getContent());

        return new DOMXPath($dom);
    }

    protected function meta(DOMXPath $dom, string $key, string $attribute = 'property'): array
    {
        $values = [];

        foreach ($dom->query("//meta[@{$attribute}='{$key}']") as $node) {
            $values[] = $node->getAttribute('content');
        }

        return $values;
    }

    /** @return list<array<string, mixed>> */
    protected function schema(DOMXPath $dom): array
    {
        $nodes = [];

        foreach ($dom->query("//script[@type='application/ld+json']") as $node) {
            $decoded = json_decode($node->textContent, true);
            $this->assertIsArray($decoded, 'Structured data must be valid JSON.');
            $nodes[] = $decoded;
        }

        return $nodes;
    }

    protected function product(string $name = 'Women’s Leather Handbag', array $attributes = [], bool $picture = true): Product
    {
        $seller = $this->person(UserRole::Seller);
        $seller->sellerProfile()->updateOrCreate([], ['business_name' => 'Kampala Bags', 'district' => 'Kampala']);
        $product = $seller->products()->create($attributes + [
            'name' => $name, 'price' => '95000.00', 'status' => ProductStatus::Approved, 'category' => 'fashion', 'subcategory' => 'Bags',
            'description' => "A soft leather handbag with two compartments.\nFits a tablet.", 'stock_quantity' => 8,
        ]);

        if ($picture) {
            ProductImage::query()->create(['product_id' => $product->id, 'disk' => 'public', 'path' => 'products/handbag.webp', 'thumbnail_path' => 'products/handbag-thumb.webp', 'position' => 0, 'is_primary' => true]);
        }

        return $product->fresh();
    }

    protected function path(Product $product): string
    {
        return ProductSeo::path($product);
    }

    public function test_the_home_page_carries_the_official_aire_share_image_and_brand_in_its_html(): void
    {
        $response = $this->get('/')->assertOk();
        $dom = $this->dom($response);

        $this->assertSame([$this->site('/images/og/aire-share.jpg')], $this->meta($dom, 'og:image'), 'Exactly one share image.');
        $this->assertSame([$this->site('/images/og/aire-share.jpg')], $this->meta($dom, 'twitter:image', 'name'));
        $this->assertSame(['AIRE'], $this->meta($dom, 'og:site_name'));
        $this->assertSame(['1200'], $this->meta($dom, 'og:image:width'));
        $this->assertSame(['630'], $this->meta($dom, 'og:image:height'));
        $this->assertSame(['image/jpeg'], $this->meta($dom, 'og:image:type'));
        $this->assertSame(['summary_large_image'], $this->meta($dom, 'twitter:card', 'name'));
        $this->assertSame($this->site('/'), $dom->query("//link[@rel='canonical']")->item(0)?->getAttribute('href'));
        $this->assertStringContainsString('AIRE', $dom->query('//title')->item(0)->textContent);
        $this->assertSame(1, $dom->query('//title')->length);
        $this->assertSame(1, $dom->query("//meta[@name='description']")->length);
        $this->assertStringStartsWith('index', $this->meta($dom, 'robots', 'name')[0]);

        $types = array_column($this->schema($dom), '@type');
        $this->assertContains('Organization', $types);
        $this->assertContains('WebSite', $types);
        $this->assertFileExists(public_path('images/og/aire-share.jpg'));
        $this->assertSame([1200, 630], array_slice(getimagesize(public_path('images/og/aire-share.jpg')), 0, 2));
        $this->assertStringNotContainsString('hero-market', $response->getContent());
    }

    public function test_no_public_page_head_mentions_the_old_brand(): void
    {
        $product = $this->product();

        foreach (['/', '/products', '/categories', '/suppliers', '/help', '/category/fashion', $this->path($product)] as $url) {
            $head = (string) preg_replace('/<script(?![^>]*ld\+json).*?<\/script>/s', '', explode('</head>', $this->get($url)->getContent())[0]);
            $this->assertStringNotContainsStringIgnoringCase('shopmate', $head, "{$url} still names the old brand.");
        }

        foreach (['/sitemap.xml', '/robots.txt'] as $file) {
            $this->assertStringNotContainsStringIgnoringCase('shopmate', $this->get($file)->getContent());
        }
    }

    public function test_a_product_page_describes_itself_from_its_real_details(): void
    {
        $product = $this->product();
        $product->details()->createMany([['name' => 'brand', 'value' => 'Zuri'], ['name' => 'condition', 'value' => 'new']]);
        $response = $this->get($this->path($product))->assertOk();
        $dom = $this->dom($response);

        $title = $dom->query('//title')->item(0)->textContent;
        $this->assertStringContainsString('Women’s Leather Handbag', $title);
        $this->assertStringContainsString('Buy Online in Uganda', $title);
        $this->assertStringEndsWith('| AIRE', $title);
        $this->assertLessThanOrEqual(70, mb_strlen($title));

        $description = $this->meta($dom, 'description', 'name')[0];
        $this->assertStringContainsString('UGX 95,000', $description);
        $this->assertStringContainsString('Kampala Bags', $description);
        $this->assertLessThanOrEqual(160, mb_strlen($description));

        $this->assertSame([$this->site($this->path($product))], $this->meta($dom, 'og:url'));
        $this->assertSame($this->site($this->path($product)), $dom->query("//link[@rel='canonical']")->item(0)->getAttribute('href'));
        $this->assertSame(['product'], $this->meta($dom, 'og:type'));
        $this->assertSame([$this->site('/storage/products/handbag.webp')], $this->meta($dom, 'og:image'), 'The product’s own picture, never a random one.');
        $this->assertSame(['95000.00'], $this->meta($dom, 'product:price:amount'));
        $this->assertStringContainsString('Zuri', $this->meta($dom, 'og:image:alt')[0]);
        $this->assertSame(1, $dom->query("//meta[@property='og:image']")->length);

        $schema = collect($this->schema($dom))->keyBy('@type');
        $item = $schema['Product'];
        $this->assertSame('Women’s Leather Handbag', $item['name']);
        $this->assertSame('Zuri', $item['brand']['name']);
        $this->assertSame('95000.00', $item['offers']['price']);
        $this->assertSame('UGX', $item['offers']['priceCurrency']);
        $this->assertSame('https://schema.org/InStock', $item['offers']['availability']);
        $this->assertSame('https://schema.org/NewCondition', $item['offers']['itemCondition']);
        $this->assertSame([$this->site('/storage/products/handbag.webp')], $item['image']);
        $this->assertArrayNotHasKey('aggregateRating', $item, 'No reviews, so no rating is invented.');
        $this->assertSame(['Home', 'Fashion', 'Bags', 'Women’s Leather Handbag'], array_column($schema['BreadcrumbList']['itemListElement'], 'name'));
        $this->assertStringContainsString('<h1>Women’s Leather Handbag</h1>', $response->getContent(), 'Readable without JavaScript.');
    }

    public function test_availability_price_and_rating_follow_the_records_never_invention(): void
    {
        $product = $this->product();
        $product->update(['stock_quantity' => 0]);
        $buyer = $this->person();
        $this->orderFor($buyer, $product);
        app(ReviewService::class)->submit($buyer, $product, 4, 'Nice');

        $item = collect($this->schema($this->dom($this->get($this->path($product)))))->firstWhere('@type', 'Product');

        $this->assertSame('https://schema.org/OutOfStock', $item['offers']['availability']);
        $this->assertSame(['ratingValue' => 4, 'reviewCount' => 1, 'bestRating' => 5, 'worstRating' => 1], array_diff_key($item['aggregateRating'], ['@type' => 1]));
        $this->assertArrayNotHasKey('itemCondition', $item['offers'], 'No condition was recorded.');
        $this->assertArrayNotHasKey('brand', $item);
        $this->assertArrayNotHasKey('sku', $item);
    }

    public function test_every_product_gets_its_own_title_and_description(): void
    {
        $a = $this->product('Solar Lamp');
        $b = $this->product('Solar Lamp');
        $c = $this->product('Kitenge Dress');
        $metadata = fn (Product $p): array => (function () use ($p): array {
            $dom = $this->dom($this->get($this->path($p)));

            return [$dom->query('//title')->item(0)->textContent, $this->meta($dom, 'description', 'name')[0]];
        })();

        $all = [$metadata($a), $metadata($b), $metadata($c)];

        $this->assertCount(3, array_unique(array_column($all, 0)), 'Titles must differ.');
        $this->assertCount(3, array_unique(array_column($all, 1)), 'Descriptions must differ.');
    }

    public function test_product_addresses_are_one_per_product_and_follow_a_rename_permanently(): void
    {
        $product = $this->product('Beaded Necklace');
        $old = $this->path($product);

        $this->get("/product/{$product->id}")->assertStatus(301)->assertRedirect($old);
        $this->get("/product/{$product->id}-something-else")->assertStatus(301)->assertRedirect($old);
        $this->get("{$old}?brokerListingId=0")->assertOk();

        $product->update(['name' => 'Beaded Maasai Necklace']);

        $this->get($old)->assertStatus(301)->assertRedirect($this->path($product->fresh()));
        $this->get($this->path($product->fresh()))->assertOk();
        // Links from before the numbered form (the old random slug) also arrive at the same place.
        $this->get('/products/'.$product->slug)->assertStatus(301)->assertRedirect($this->path($product->fresh()));
        $this->assertSame(['/product/'.$product->id.'-beaded-maasai-necklace'], [$this->path($product->fresh())]);
    }

    public function test_a_product_taken_down_is_gone_and_one_never_published_is_not_found(): void
    {
        $gone = $this->product('Old Radio');
        $pending = $this->product('Not Yet', ['status' => ProductStatus::PendingReview]);

        $gone->update(['archived_at' => now()]);

        $this->get($this->path($gone))->assertStatus(410)->assertHeader('X-Robots-Tag', 'noindex, nofollow');
        $this->get($this->path($pending))->assertNotFound();
        $this->get('/product/999999')->assertNotFound();
    }

    public function test_categories_and_types_are_indexed_by_what_they_hold_and_thin_ones_are_kept_out(): void
    {
        $this->product('Black Handbag', ['subcategory' => 'Bags']);
        $this->product('Brown Handbag', ['subcategory' => 'Bags', 'price' => '120000.00']);
        $this->product('Leather Shoes', ['subcategory' => 'Shoes']);
        $dom = $this->dom($this->get('/category/fashion')->assertOk());

        $this->assertStringContainsString('Fashion Online in Uganda', $dom->query('//title')->item(0)->textContent);
        $this->assertSame($this->site('/category/fashion'), $dom->query("//link[@rel='canonical']")->item(0)->getAttribute('href'));
        $this->assertStringStartsWith('index', $this->meta($dom, 'robots', 'name')[0]);
        $description = $this->meta($dom, 'description', 'name')[0];
        $this->assertStringContainsString('3 products from UGX 95,000 to UGX 120,000', $description, 'Described from what it really holds.');
        $this->assertStringContainsString('Leather Shoes', $description);
        $this->assertContains('BreadcrumbList', array_column($this->schema($dom), '@type'));

        // The server HTML links to the types and to the products themselves.
        $html = $this->get('/category/fashion')->getContent();
        $this->assertStringContainsString('<a href="'.$this->site('/category/fashion/bags').'">Bags</a>', $html);
        $this->assertStringContainsString('<a href="'.$this->site($this->path(Product::query()->where('name', 'Leather Shoes')->firstOrFail())).'">Leather Shoes</a>', $html);

        // Two bags out of three products: a real, smaller list.
        $sub = $this->dom($this->get('/category/fashion/bags')->assertOk());
        $this->assertStringContainsString('Bags for Sale in Uganda', $sub->query('//title')->item(0)->textContent);
        $this->assertSame($this->site('/category/fashion/bags'), $sub->query("//link[@rel='canonical']")->item(0)->getAttribute('href'));
        $this->assertStringStartsWith('index', $this->meta($sub, 'robots', 'name')[0]);
        $this->assertNotSame($this->meta($dom, 'description', 'name')[0], $this->meta($sub, 'description', 'name')[0]);

        // One shoe is only that product's page again; empty and unknown lists are not for search. All keep their links.
        $this->assertSame(['noindex, follow'], $this->meta($this->dom($this->get('/category/fashion/shoes')->assertOk()), 'robots', 'name'));
        $this->assertSame(['noindex, follow'], $this->meta($this->dom($this->get('/category/gadget')->assertOk()), 'robots', 'name'));
        $this->get('/category/fashion/not-a-type')->assertNotFound();
        $this->get('/category/not-a-category')->assertNotFound();

        // A type holding every product of its category only repeats it.
        Product::query()->where('name', 'Leather Shoes')->update(['subcategory' => 'Bags']);
        Version::bump();
        $this->assertSame(['noindex, follow'], $this->meta($this->dom($this->get('/category/fashion/bags')->assertOk()), 'robots', 'name'));
        $this->assertStringStartsWith('index', $this->meta($this->dom($this->get('/category/fashion')->assertOk()), 'robots', 'name')[0]);
    }

    public function test_the_category_sitemap_follows_the_same_rules_as_the_pages(): void
    {
        $this->product('One Handbag', ['subcategory' => 'Bags']);
        $this->assertStringNotContainsString('/category/fashion', $this->get('/sitemaps/categories.xml')->getContent(), 'A list of one is not offered.');

        $this->product('Two Handbag', ['subcategory' => 'Bags']);
        $this->product('Pair Of Shoes', ['subcategory' => 'Shoes']);
        $map = $this->get('/sitemaps/categories.xml')->getContent();
        $this->assertStringContainsString($this->site('/category/fashion').'<', $map);
        $this->assertStringContainsString($this->site('/category/fashion/bags').'<', $map);
        $this->assertStringNotContainsString('/category/fashion/shoes', $map, 'A single product is not a list.');
        $this->assertMatchesRegularExpression('#<lastmod>\d{4}-#', $map, 'Dates come from real product changes.');
    }

    public function test_every_address_in_the_sitemaps_is_a_real_indexable_canonical_page(): void
    {
        foreach (['One', 'Two', 'Three'] as $name) {
            $this->product("{$name} Handbag", ['subcategory' => 'Bags']);
        }

        $addresses = [];

        foreach (['/sitemaps/pages.xml', '/sitemaps/categories.xml', '/sitemaps/products-1.xml'] as $file) {
            preg_match_all('#<loc>(.*?)</loc>#', $this->get($file)->assertOk()->getContent(), $found);
            $addresses = [...$addresses, ...$found[1]];
        }

        $this->assertSame($addresses, array_values(array_unique($addresses)), 'No address twice.');
        $this->assertNotEmpty($addresses);

        foreach ($addresses as $address) {
            $path = parse_url($address, PHP_URL_PATH);
            $dom = $this->dom($this->get($path)->assertOk());

            $this->assertStringStartsWith('index', $this->meta($dom, 'robots', 'name')[0], "{$address} is listed but not indexable.");
            $this->assertSame($address, $dom->query("//link[@rel='canonical']")->item(0)->getAttribute('href'), "{$address} is not its own canonical.");
        }
    }

    public function test_sorted_filtered_and_searched_lists_are_not_indexed_and_point_at_the_clean_page(): void
    {
        $this->product();

        foreach (['/category/fashion?sort=price-asc', '/category/fashion?min=1000', '/products?q=bag', '/products?sort=newest'] as $url) {
            $dom = $this->dom($this->get($url)->assertOk());

            $this->assertSame(['noindex, nofollow'], $this->meta($dom, 'robots', 'name'), $url);
        }

        $this->assertSame($this->site('/category/fashion/bags'), $this->dom($this->get('/category/fashion?subcategory=Bags'))->query("//link[@rel='canonical']")->item(0)->getAttribute('href'));
        $this->assertSame($this->site('/products'), $this->dom($this->get('/products?sort=newest'))->query("//link[@rel='canonical']")->item(0)->getAttribute('href'));
    }

    public function test_private_and_working_pages_are_never_offered_to_search_engines(): void
    {
        foreach (['/cart', '/login', '/register'] as $url) {
            $response = $this->get($url);

            $this->assertSame(['noindex, nofollow'], $this->meta($this->dom($response), 'robots', 'name'), $url);
        }

        $this->get('/checkout')->assertRedirect()->assertHeader('X-Robots-Tag', 'noindex, nofollow');
        $this->actingAs($this->person())->get('/orders')->assertHeader('X-Robots-Tag', 'noindex, nofollow');
        $this->actingAs($this->person())->get('/admin/dashboard')->assertHeader('X-Robots-Tag', 'noindex, nofollow');
        $this->get('/no-such-page')->assertNotFound()->assertHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    public function test_robots_txt_allows_the_shop_blocks_private_areas_and_names_the_sitemap(): void
    {
        $response = $this->get('/robots.txt')->assertOk()->assertHeader('Content-Type', 'text/plain; charset=UTF-8');
        $text = $response->getContent();

        $this->assertStringContainsString("User-agent: *\nAllow: /", $text);

        foreach (['/admin', '/seller', '/cart', '/checkout', '/orders', '/dashboard', '/settings', '/login'] as $path) {
            $this->assertStringContainsString("Disallow: {$path}\n", $text);
        }

        $this->assertStringNotContainsString('Disallow: /build', $text, 'Styles and scripts must stay crawlable.');
        $this->assertStringNotContainsString('Disallow: /storage', $text, 'Product pictures must stay crawlable.');
        $this->assertStringNotContainsString('Disallow: /product', $text);
        $this->assertStringContainsString('Sitemap: '.$this->site('/sitemap.xml'), $text);
    }

    public function test_the_sitemap_lists_exactly_what_may_be_found_and_follows_the_catalogue(): void
    {
        $live = $this->product('Live Handbag');
        $pending = $this->product('Pending Handbag', ['status' => ProductStatus::PendingReview]);
        $archived = $this->product('Archived Handbag', ['archived_at' => now()]);
        $private = $this->product('Private Request Item', ['visibility' => 'private']);
        $suspended = $this->product('Suspended Shop Item');
        $suspended->seller->forceFill(['suspended_at' => now()])->save();

        $index = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8');
        $this->assertNotFalse(simplexml_load_string($index->getContent()), 'The index must be valid XML.');
        $this->assertStringContainsString($this->site('/sitemaps/products-1.xml'), $index->getContent());
        $this->assertStringContainsString($this->site('/sitemaps/categories.xml'), $index->getContent());

        $products = $this->get('/sitemaps/products-1.xml')->assertOk();
        $xml = simplexml_load_string($products->getContent());
        $this->assertNotFalse($xml);
        $listed = $products->getContent();

        $this->assertStringContainsString($this->site($this->path($live)), $listed);
        $this->assertStringContainsString($this->site('/storage/products/handbag.webp'), $listed, 'Product pictures are listed.');
        $this->assertMatchesRegularExpression('#<lastmod>\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+00:00</lastmod>#', $listed);

        foreach ([$pending, $archived, $private, $suspended] as $excluded) {
            $this->assertStringNotContainsString("/product/{$excluded->id}-", $listed, "{$excluded->name} must not be listed.");
        }

        $this->assertStringNotContainsString('/category/gadget', $this->get('/sitemaps/categories.xml')->getContent());
        $this->get('/sitemaps/products-9.xml')->assertNotFound();
        $this->assertNotFalse(simplexml_load_string($this->get('/sitemaps/pages.xml')->getContent()));

        // The sitemap moves with the catalogue, without waiting for a timer.
        $live->update(['name' => 'Renamed Handbag']);
        $this->assertStringContainsString('renamed-handbag', $this->get('/sitemaps/products-1.xml')->getContent());
        $live->update(['archived_at' => now()]);
        $this->assertStringNotContainsString("/product/{$live->id}-", $this->get('/sitemaps/products-1.xml')->getContent());
    }

    public function test_the_sitemap_splits_into_more_files_as_the_catalogue_grows(): void
    {
        config(['seo.sitemap_chunk' => 2]);

        foreach (range(1, 5) as $i) {
            $this->product("Item {$i}");
        }

        $index = $this->get('/sitemap.xml')->getContent();

        foreach ([1, 2, 3] as $n) {
            $this->assertStringContainsString("/sitemaps/products-{$n}.xml", $index);
        }

        $this->assertStringNotContainsString('/sitemaps/products-4.xml', $index);
        $this->assertSame(1, substr_count($this->get('/sitemaps/products-3.xml')->getContent(), '<url>'));
    }

    public function test_last_modified_moves_with_what_a_search_engine_sees_and_not_with_every_sale(): void
    {
        $product = $this->product();
        $first = $product->fresh()->content_updated_at;

        $this->travel(2)->hours();
        $product->update(['stock_quantity' => 7]);
        $this->assertTrue($first->equalTo($product->fresh()->content_updated_at), 'Stock moving is not a content change.');

        $product->update(['price' => '90000.00']);
        $this->assertTrue($product->fresh()->content_updated_at->greaterThan($first));

        $after = $product->fresh()->content_updated_at;
        $this->travel(1)->hours();
        $product->update(['stock_quantity' => 0]);
        $this->assertTrue($product->fresh()->content_updated_at->greaterThan($after), 'Selling out changes availability.');
    }

    public function test_the_merchant_feed_has_real_values_and_only_for_sale_products(): void
    {
        $live = $this->product('Feed Handbag');
        $live->details()->create(['name' => 'brand', 'value' => 'Zuri']);
        $this->product('Hidden Handbag', ['status' => ProductStatus::Rejected]);

        $response = $this->get('/feeds/google-merchant.xml')->assertOk();
        $xml = simplexml_load_string($response->getContent());
        $this->assertNotFalse($xml);
        $xml->registerXPathNamespace('g', 'http://base.google.com/ns/1.0');

        $this->assertCount(1, $xml->xpath('//item'));
        $this->assertSame('95000.00 UGX', (string) $xml->xpath('//g:price')[0]);
        $this->assertSame('in_stock', (string) $xml->xpath('//g:availability')[0]);
        $this->assertSame('Zuri', (string) $xml->xpath('//g:brand')[0]);
        $this->assertSame($this->site($this->path($live)), (string) $xml->xpath('//item/link')[0]);
        $this->assertSame($this->site('/storage/products/handbag.webp'), (string) $xml->xpath('//g:image_link')[0]);
        $this->assertCount(0, $xml->xpath('//g:identifier_exists'), 'A brand is known, so nothing is declared missing.');
    }

    public function test_navigation_inside_the_app_carries_the_page_s_own_title(): void
    {
        $product = $this->product();
        $page = $this->get($this->path($product), ['X-Inertia' => 'true', 'X-Inertia-Version' => (new HandleInertiaRequests)->version(request()) ?? ''])->json();

        $this->assertStringContainsString('Women’s Leather Handbag', $page['props']['seo']['title']);
        $this->assertSame($this->site($this->path($product)), $page['props']['seo']['canonical']);
    }

    public function test_titles_and_descriptions_are_safely_escaped(): void
    {
        $product = $this->product('Tea "Special" <script>alert(1)</script> & Co');
        $html = $this->get($this->path($product))->getContent();

        $this->assertStringNotContainsString('<script>alert(1)</script>', $html);
        $this->assertCount(1, array_filter($this->schema($this->dom($this->get($this->path($product)))), fn (array $n): bool => $n['@type'] === 'Product'));
    }

    public function test_the_home_page_says_what_it_is_in_its_own_html(): void
    {
        $this->product('Black Handbag', ['subcategory' => 'Bags']);
        $this->product('Brown Handbag', ['subcategory' => 'Bags']);
        $html = $this->get('/')->assertOk()->getContent();
        $body = (string) preg_replace('#<script.*?</script>#s', '', substr($html, (int) strpos($html, '</head>')));
        $text = trim((string) preg_replace('/\s+/', ' ', strip_tags($body)));

        $this->assertSame(1, substr_count($html, '<h1>'), 'One heading, written by the server.');
        $this->assertStringContainsString('<h1>AIRE: online shopping in Uganda</h1>', $html);
        $this->assertGreaterThan(60, str_word_count($text), 'Real words in the first response.');
        $this->assertStringContainsString('online marketplace for Uganda', $text);
        $this->assertStringContainsString('<a href="'.$this->site('/category/fashion').'">Fashion</a>', $html);
        $this->assertStringContainsString('Black Handbag</a>', $html);
        $this->assertStringContainsString('<a href="'.$this->site($this->path(Product::query()->where('name', 'Black Handbag')->firstOrFail())).'">', $html);
        $this->assertStringNotContainsString('ShopMate', $html);
        $this->assertStringContainsString('<noscript>', $html, 'It lives in the server HTML and is not drawn over the page.');
    }

    public function test_the_help_and_shops_pages_have_server_text_that_matches_the_page(): void
    {
        $this->product('Black Handbag');
        $help = $this->get('/help')->assertOk();

        foreach (HelpContent::faqs() as $faq) {
            $this->assertStringContainsString(e($faq['question']), $help->getContent());
        }

        $this->assertSame(HelpContent::faqs(), $help->viewData('page')['props']['faqs'], 'The page and the server text share one source.');
        $this->assertStringContainsString('<h1>Help Centre</h1>', $help->getContent());

        $shops = $this->get('/suppliers')->assertOk()->getContent();
        $this->assertStringContainsString('<h1>Shops and suppliers in Uganda</h1>', $shops);
        $this->assertStringContainsString('Kampala Bags</a>', $shops);
    }

    public function test_descriptions_never_stop_in_the_middle_of_a_sentence(): void
    {
        $long = 'Android smartphone with a large Super AMOLED display, triple rear camera and long-lasting battery with fast charging. Dual SIM with microSD expansion. Brand new and sealed, with charger and cable in the box. Comes with a warranty.';
        $product = $this->product('Samsung Galaxy A15', ['description' => $long]);
        $description = $this->meta($this->dom($this->get($this->path($product))), 'description', 'name')[0];

        $this->assertStringContainsString('Android smartphone with a large Super AMOLED display, triple rear camera and long-lasting battery with fast charging.', $description);
        $this->assertStringNotContainsString('…', $description);
        $this->assertStringNotContainsString('..', $description);
        $this->assertMatchesRegularExpression('/[.!?]$/', $description, 'It ends on a full stop.');
        $this->assertStringContainsString('UGX 95,000', $description);

        $this->assertSame(['A first sentence.', 'A second one!', 'No stop.'], ProductSeo::sentences('A first sentence.  A second one! No stop'));
        $this->assertSame('Buy X online in Uganda. UGX 1, in stock.', ProductSeo::compose('Buy X online in Uganda.', [str_repeat('Long words here. ', 30).'End.'], ['UGX 1, in stock.']), 'A sentence that cannot fit is left out whole, never cut.');
    }

    public function test_a_mistyped_brand_follows_the_product_name_and_a_placeholder_is_not_a_brand(): void
    {
        $tv = $this->product('Hisense 55 Inch 4K UHD LED VIDA Smart TV');
        $tv->details()->create(['name' => 'brand', 'value' => 'Hicense']);
        $page = $this->get($this->path($tv))->assertOk();
        $item = collect($this->schema($this->dom($page)))->firstWhere('@type', 'Product');
        $this->assertSame('Hisense', $item['brand']['name']);
        $this->assertStringNotContainsString('Hicense', $page->getContent());
        $this->assertSame('Hisense', collect($page->viewData('page')['props']['product']['details'])->firstWhere('label', 'Brand')['value'], 'The page shows the same spelling.');

        $buds = $this->product('Wireless Bluetooth Earbuds');
        $buds->details()->create(['name' => 'brand', 'value' => 'Generic']);
        $page = $this->get($this->path($buds))->assertOk();
        $this->assertArrayNotHasKey('brand', collect($this->schema($this->dom($page)))->firstWhere('@type', 'Product'), 'Generic is not a brand.');
        $this->assertStringNotContainsString('by Generic', $page->getContent());

        $other = $this->product('Plain Kettle');
        $other->details()->create(['name' => 'brand', 'value' => 'Zuri']);
        $this->assertSame('Zuri', ProductSeo::brand($other->fresh(['details'])), 'A brand that matches nothing in the name is left as recorded.');
    }

    public function test_the_page_text_for_crawlers_carries_the_products_details_and_options(): void
    {
        $product = $this->product('Cotton Dress', ['weight_kg' => '0.4']);
        $product->details()->create(['name' => 'condition', 'value' => 'new']);
        $product->variants()->create(['size' => 'M', 'color' => 'Red', 'price' => '95000.00', 'stock_quantity' => 3]);
        $html = $this->get($this->path($product))->assertOk()->getContent();

        $this->assertStringContainsString('<h2>About this product</h2>', $html);
        $this->assertStringContainsString('Weight: 0.4 kg', $html);
        $this->assertStringContainsString('<li>M / Red</li>', $html);
        $this->assertStringContainsString('<a href="'.$this->site('/category/fashion').'">Fashion</a>', $html);
        $this->assertStringContainsString('<a href="'.$this->site('/category/fashion/bags').'">Bags</a>', $html);
        $this->assertStringNotContainsString('Warranty', $html, 'Nothing is added that the seller did not record.');
    }

    public function test_the_application_presents_itself_as_aire_whatever_the_environment_name_is(): void
    {
        config(['app.name' => 'ShopMate']);
        $page = $this->get('/')->assertOk()->viewData('page');

        $this->assertSame('AIRE', $page['props']['name']);
        $this->assertStringNotContainsString('ShopMate', $this->get('/')->getContent());
        $this->assertSame('AIRE', config('seo.brand'));
    }

    public function test_the_robots_file_that_ships_with_the_code_matches_what_the_application_would_serve(): void
    {
        // The server hands out a file in public/ before Laravel is asked, and a deployment only adds to public/.
        // So the file is part of the code, and this keeps it identical to the rules in config/seo.php.
        config(['seo.site_url' => 'https://shop.resnetsystems.com']);
        $served = $this->get('/robots.txt')->assertOk()->getContent();
        $shipped = (string) file_get_contents(public_path('robots.txt'));

        $this->assertSame($served, $shipped);
        $this->assertStringContainsString('Sitemap: https://shop.resnetsystems.com/sitemap.xml', $shipped);
        $this->assertStringContainsString("User-agent: *\nAllow: /\n", $shipped);
        $this->assertStringNotContainsString('Disallow: /build', $shipped);
        $this->assertStringNotContainsString('Disallow: /storage', $shipped);
        $this->assertStringNotContainsString('Disallow: /product', $shipped);
    }

    public function test_pages_and_sitemaps_work_with_a_cache_that_stores_values_as_text(): void
    {
        // The array cache keeps objects as they are; the file, database and redis caches do not. Production uses one of those.
        $path = storage_path('framework/testing/seo-cache-'.bin2hex(random_bytes(4)));
        config(['cache.default' => 'file', 'cache.stores.file.path' => $path]);
        app('cache')->forgetDriver('file');

        $this->product('Black Handbag', ['subcategory' => 'Bags']);
        $this->product('Brown Handbag', ['subcategory' => 'Bags']);
        $this->product('Leather Shoes', ['subcategory' => 'Shoes']);

        foreach (['/category/fashion', '/category/fashion/bags', '/', '/sitemaps/categories.xml', '/sitemaps/products-1.xml', '/sitemap.xml'] as $url) {
            $this->get($url)->assertOk();
            $this->get($url)->assertOk();
        }

        File::deleteDirectory($path);
    }

    public function test_only_the_signed_in_user_model_is_not_needed_to_read_public_seo_files(): void
    {
        foreach (['/robots.txt', '/sitemap.xml', '/sitemaps/pages.xml', '/sitemaps/categories.xml', '/feeds/google-merchant.xml'] as $url) {
            $this->get($url)->assertOk();
        }

        $this->assertInstanceOf(User::class, $this->person());
    }
}
