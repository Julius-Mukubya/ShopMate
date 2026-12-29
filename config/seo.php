<?php

/*
 * How Aire presents itself to search engines and social networks. The public brand is AIRE and does not depend on
 * APP_NAME, which a server may still have set to an older name.
 */
return [

    'brand' => 'AIRE',

    // The public address every canonical link, sitemap entry and share image uses. Production defaults to the live
    // site, so a server whose APP_URL was never set cannot publish localhost addresses to search engines.
    'site_url' => rtrim((string) env('SEO_SITE_URL', env('APP_ENV') === 'production' ? 'https://shop.resnetsystems.com' : env('APP_URL', 'http://localhost')), '/'),

    'locale' => 'en_UG',

    'tagline' => 'Everything within reach',

    'description' => 'Shop online in Uganda on AIRE. Discover products from independent shops and verified suppliers, compare prices and order with delivery across Uganda.',

    // 1200 x 630, made from the official AIRE logo.
    'image' => [
        'path' => '/images/og/aire-share.jpg',
        'mime' => 'image/jpeg',
        'width' => 1200,
        'height' => 630,
        'alt' => 'AIRE: shop online in Uganda',
    ],

    // Entries per sitemap file (the protocol allows 50,000; smaller files are quicker to build and fetch).
    'sitemap_chunk' => 5000,

    // How long a built sitemap or feed is reused. Any change to the catalogue also replaces it at once.
    'cache_seconds' => 3600,

    // When a list of products earns its own address in search. A list of one is only the product page again, and a
    // type that holds every product of its category only repeats the category, so neither is offered to search
    // engines (they stay open to visitors, and pass their links on). Both rules apply as the catalogue grows.
    'listing' => [
        'min_products' => 2,
    ],

    // Paths that are never for search engines. They are also protected by sign-in; this only stops crawling.
    'disallow' => [
        '/admin', '/seller', '/broker/dashboard', '/dashboard', '/settings', '/account', '/cart', '/checkout',
        '/orders', '/messages', '/wishlist', '/notifications', '/support', '/reports', '/announcements',
        '/login', '/register', '/forgot-password', '/reset-password', '/two-factor-challenge', '/passkeys',
        '/push', '/attachments', '/media', '/location', '/search/suggestions', '/recently-viewed', '/also-viewed',
        '/api', '/webhooks', '/payments', '/a/', '/live',
    ],
];
