<?php

namespace App\Seo;

use Illuminate\Support\Str;

/**
 * What the current page says about itself to search engines and social networks. A controller describes its page here;
 * the page shell prints it into the HTML head, where crawlers that do not run JavaScript can read it.
 *
 * Pages that never describe themselves are not indexed, so a private or unfinished page cannot leak into search.
 */
final class Seo
{
    private ?string $title = null;

    private ?string $description = null;

    private ?string $path = null;

    private bool $index = false;

    /** A page kept out of search that still passes its links on (a thin list whose products are reachable elsewhere). */
    private bool $follow = false;

    private string $type = 'website';

    private ?string $image = null;

    private ?string $imageAlt = null;

    private bool $defaultImage = true;

    private ?string $preload = null;

    /** @var list<array<string, mixed>> */
    private array $data = [];

    /** @var list<array{name: string, path: string}> */
    private array $crumbs = [];

    private ?string $fallback = null;

    /** @var array<string, string> */
    private array $og = [];

    /** An absolute address on the public site. */
    public static function url(string $path = '/'): string
    {
        if (preg_match('#^https?://#i', $path) === 1) {
            return $path;
        }

        return (string) config('seo.site_url').'/'.ltrim($path, '/');
    }

    public static function brand(): string
    {
        return (string) config('seo.brand');
    }

    /** A title ending with the brand, cut at a word so search results do not truncate it mid-word. */
    public static function title(string $title): string
    {
        $suffix = ' | '.self::brand();

        return Str::limit(trim($title), 70 - mb_strlen($suffix), '', true).$suffix;
    }

    /**
     * A description kept to a length results can show. Text that already fits is never touched. Longer text ends at the
     * last full sentence that fits and only when there is none, at a word with an ellipsis, so it never stops mid-sentence.
     */
    public static function describe(string $text, int $limit = 200): string
    {
        $text = trim((string) preg_replace('/\s+/u', ' ', strip_tags($text)));

        if (mb_strlen($text) <= $limit) {
            return $text;
        }

        $head = mb_substr($text, 0, $limit);
        $stop = max((int) mb_strrpos($head, '. '), (int) mb_strrpos($head, '! '), (int) mb_strrpos($head, '? '));

        if ($stop >= 60) {
            return mb_substr($head, 0, $stop + 1);
        }

        $cut = (string) preg_replace('/\s+\S*$/u', '', mb_substr($text, 0, $limit - 2));

        return rtrim($cut, ' ,.;:-').'…';
    }

    /** Describes an indexable page. */
    public function page(string $title, string $description, string $path, string $type = 'website'): self
    {
        $this->title = $title;
        $this->description = self::describe($description);
        $this->path = '/'.ltrim($path, '/');
        $this->type = $type;
        $this->index = true;

        return $this;
    }

    /** A page that exists for people but must stay out of search. */
    public function hidden(?string $title = null): self
    {
        $this->index = false;
        $this->title = $title ?? $this->title;

        return $this;
    }

    public function indexable(bool $yes, bool $follow = false): self
    {
        $this->index = $yes;
        $this->follow = ! $yes && $follow;

        return $this;
    }

    /** The picture shown when the page is shared: a page's own picture, never a random one. */
    public function image(?string $url, ?string $alt = null): self
    {
        if ($url !== null && $url !== '') {
            $this->image = str_starts_with($url, 'http') ? $url : self::url($url);
            $this->imageAlt = $alt;
            $this->defaultImage = false;
        }

        return $this;
    }

    /** Asks the browser to fetch the main picture early, which speeds up the largest paint. */
    public function preload(?string $url): self
    {
        $this->preload = $url === null || $url === '' ? null : (str_starts_with($url, 'http') ? $url : self::url($url));

        return $this;
    }

    /** @param  array<string, mixed>  $node */
    public function data(array $node): self
    {
        $this->data[] = $node;

        return $this;
    }

    /** @param  list<array{name: string, path: string}>  $crumbs */
    public function crumbs(array $crumbs): self
    {
        $this->crumbs = $crumbs;

        return $this;
    }

    /** Extra Open Graph properties, such as product:price:amount. */
    public function og(string $property, string $value): self
    {
        $this->og[$property] = $value;

        return $this;
    }

    /** Plain HTML for visitors and crawlers that do not run JavaScript. Must already be escaped. */
    public function fallback(?string $html): self
    {
        $this->fallback = $html;

        return $this;
    }

    /** @return array<string, mixed> */
    public function view(): array
    {
        $title = $this->title !== null ? $this->title : self::brand().': '.config('seo.tagline');
        $path = $this->path;
        $image = $this->image ?? self::url((string) config('seo.image.path'));
        $default = $this->defaultImage;

        return [
            'title' => $title,
            'description' => $this->description ?? (string) config('seo.description'),
            'canonical' => $path === null ? null : self::url($path),
            'robots' => $this->index ? 'index, follow, max-image-preview:large' : ($this->follow ? 'noindex, follow' : 'noindex, nofollow'),
            'index' => $this->index,
            'type' => $this->type,
            'image' => $image,
            'imageSecure' => str_replace('http://', 'https://', $image),
            'imageAlt' => $this->imageAlt ?? (string) config('seo.image.alt'),
            'imageWidth' => $default ? (int) config('seo.image.width') : null,
            'imageHeight' => $default ? (int) config('seo.image.height') : null,
            'imageType' => $default ? (string) config('seo.image.mime') : null,
            'preload' => $this->preload,
            'og' => $this->og,
            'graph' => $this->index ? $this->graph($title) : [],
            'fallback' => $this->index || $this->follow ? $this->fallback : null,
            'brand' => self::brand(),
            'locale' => (string) config('seo.locale'),
        ];
    }

    /** The small set the browser needs to keep the tab current when a visitor moves between pages. */
    /** @return array{title: string, description: string, canonical: string|null, robots: string} */
    public function forClient(): array
    {
        $view = $this->view();

        return ['title' => $view['title'], 'description' => $view['description'], 'canonical' => $view['canonical'], 'robots' => $view['robots']];
    }

    /** @return list<array<string, mixed>> */
    private function graph(string $title): array
    {
        $nodes = [];

        if ($this->path === '/') {
            $nodes[] = [
                '@context' => 'https://schema.org', '@type' => 'Organization', '@id' => self::url('/#organization'),
                'name' => self::brand(), 'url' => self::url('/'),
                'logo' => ['@type' => 'ImageObject', 'url' => self::url('/images/brand/aire-full.png')],
            ];
            $nodes[] = [
                '@context' => 'https://schema.org', '@type' => 'WebSite', '@id' => self::url('/#website'),
                'name' => self::brand(), 'url' => self::url('/'), 'inLanguage' => 'en-UG',
                'publisher' => ['@id' => self::url('/#organization')],
                'potentialAction' => ['@type' => 'SearchAction', 'target' => ['@type' => 'EntryPoint', 'urlTemplate' => self::url('/products').'?q={search_term_string}'], 'query-input' => 'required name=search_term_string'],
            ];
        } else {
            $nodes[] = [
                '@context' => 'https://schema.org', '@type' => 'WebPage', 'name' => $title, 'url' => self::url((string) $this->path),
                'description' => $this->description, 'isPartOf' => ['@id' => self::url('/#website')], 'inLanguage' => 'en-UG',
            ];
        }

        if (count($this->crumbs) > 1) {
            $nodes[] = [
                '@context' => 'https://schema.org', '@type' => 'BreadcrumbList',
                'itemListElement' => array_map(fn (array $crumb, int $i): array => [
                    '@type' => 'ListItem', 'position' => $i + 1, 'name' => $crumb['name'], 'item' => self::url($crumb['path']),
                ], $this->crumbs, array_keys($this->crumbs)),
            ];
        }

        return [...$nodes, ...$this->data];
    }
}
