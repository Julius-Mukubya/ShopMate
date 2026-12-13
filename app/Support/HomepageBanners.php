<?php

namespace App\Support;

/**
 * What a homepage banner may look like. Colours come from a short list of themes so every banner keeps the Aire look and
 * text stays readable; the built-in banners are the ones the homepage showed before banners became editable records.
 */
final class HomepageBanners
{
    public const CAROUSEL = 'carousel';

    public const SECONDARY_TOP = 'secondary-top';

    public const SECONDARY_BOTTOM = 'secondary-bottom';

    /** @var array<string, string> placement => label */
    public const PLACEMENTS = [
        self::CAROUSEL => 'Main hero carousel',
        self::SECONDARY_TOP => 'Top-right promotional banner',
        self::SECONDARY_BOTTOM => 'Bottom-right promotional banner',
    ];

    /** @var array<string, array{label: string, background: string, tone: string}> */
    public const THEMES = [
        'royal' => ['label' => 'Royal blue (white text)', 'background' => 'linear-gradient(115deg, #082763 0%, #0a3585 52%, #0c5fd0 100%)', 'tone' => 'dark'],
        'ocean' => ['label' => 'Ocean blue (white text)', 'background' => 'linear-gradient(115deg, #0a3585 0%, #0b6fd8 60%, #009afa 100%)', 'tone' => 'dark'],
        'sky' => ['label' => 'Sky (dark text)', 'background' => 'linear-gradient(115deg, #d6ebff 0%, #eaf5ff 60%, #ffffff)', 'tone' => 'light'],
        'ice' => ['label' => 'Ice (dark text)', 'background' => 'linear-gradient(120deg, #cfe8ff 0%, #e8f4ff 100%)', 'tone' => 'light'],
        'cream' => ['label' => 'Cream (dark text)', 'background' => 'linear-gradient(115deg, #fff3e2 0%, #fff9f0 60%, #ffffff)', 'tone' => 'light'],
        'sand' => ['label' => 'Sand (dark text)', 'background' => 'linear-gradient(120deg, #f4e9dc 0%, #fbf5ee 100%)', 'tone' => 'light'],
    ];

    public const KIND_CUSTOM = 'custom';

    public const KIND_IMAGE = 'image';

    /**
     * Sizes for complete-image banners, worked out from the homepage's real containers (resources/js/components/home/hero.tsx):
     * the carousel is 160 px tall on phones (176 px from 640 px wide), 256 px from 768 px and 300 px from 1024 px, and fills
     * the page width (about 909 px wide at the widest, 632 px at 1024 px); the two promotional banners are 96 px tall on phones
     * (about 270 to 294 px wide) and 144 px tall beside the carousel from 1024 px (about 454 px wide at the widest, 316 px at 1024 px).
     * Pictures fill their box and are trimmed a little at the edges when the box is a different shape, so the advice also gives
     * the part of the picture that is always kept.
     *
     * @var array<string, array<string, string>>
     */
    public const IMAGE_SIZES = [
        self::CAROUSEL => [
            'desktop' => '1800 × 600 px (3:1). Keep wording and logos inside the middle 70% of the width: the box is 3:1 on wide screens but about 2.1:1 on a small laptop.',
            'mobile' => '1200 × 540 px (about 2.2:1), optional. Used on phones up to 479 px wide, where the box is between 2:1 and 2.8:1. Keep wording inside the middle 80%. Without it, the main picture is used.',
        ],
        self::SECONDARY_TOP => [
            'desktop' => '1200 × 400 px (3:1). Keep wording inside the middle 70% of the width. The same picture serves phones, where the box is about 3:1.',
        ],
        self::SECONDARY_BOTTOM => [
            'desktop' => '1200 × 400 px (3:1). Keep wording inside the middle 70% of the width. The same picture serves phones, where the box is about 3:1.',
        ],
    ];

    /**
     * The banners the homepage had built in, in the order it showed them. "art" is a picture shipped with the site.
     *
     * @return list<array{slot: string, placement: string, position: int, title: string, subtitle: string, cta: string, href: string, art: string, theme: string}>
     */
    public static function builtIn(): array
    {
        return [
            ['slot' => 'everything-within-reach', 'placement' => self::CAROUSEL, 'position' => 1, 'title' => 'Everything within reach.', 'subtitle' => 'Discover products and shop from independent businesses across Uganda.', 'cta' => 'Start shopping', 'href' => '/products', 'art' => 'products-primary', 'theme' => 'royal'],
            ['slot' => 'big-choices', 'placement' => self::CAROUSEL, 'position' => 2, 'title' => 'Big choices. Local shops.', 'subtitle' => 'Find products for every part of your life.', 'cta' => 'Browse categories', 'href' => '/categories', 'art' => 'slide-choices', 'theme' => 'sky'],
            ['slot' => 'favourite-shop', 'placement' => self::CAROUSEL, 'position' => 3, 'title' => 'Discover your next favourite shop.', 'subtitle' => 'Explore businesses and shop directly from them.', 'cta' => 'Discover shops', 'href' => '/suppliers', 'art' => 'slide-shops', 'theme' => 'ocean'],
            ['slot' => 'request-a-product', 'placement' => self::CAROUSEL, 'position' => 4, 'title' => 'Can’t find what you need?', 'subtitle' => 'Post a request and receive offers from shops.', 'cta' => 'Post a request', 'href' => '/requests', 'art' => 'slide-request', 'theme' => 'cream'],
            ['slot' => 'fashion', 'placement' => self::SECONDARY_TOP, 'position' => 1, 'title' => 'Find your style.', 'subtitle' => 'Explore fashion from independent shops.', 'cta' => 'Shop fashion', 'href' => '/category/fashion', 'art' => 'products-fashion', 'theme' => 'sand'],
            ['slot' => 'electronics', 'placement' => self::SECONDARY_BOTTOM, 'position' => 1, 'title' => 'Upgrade your everyday.', 'subtitle' => 'Discover electronics and accessories.', 'cta' => 'Explore electronics', 'href' => '/category/gadget', 'art' => 'products-electronics', 'theme' => 'ice'],
        ];
    }

    /** A link must stay on this site: one slash, then the path. */
    public static function isInternalLink(string $link): bool
    {
        return preg_match('/^\/(?!\/)[^\s\\\\]*$/', $link) === 1;
    }
}
