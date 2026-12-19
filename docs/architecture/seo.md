# Search visibility (SEO)

Aire is a client-rendered Inertia app. Search engines and link previews (WhatsApp, Facebook, X, LinkedIn) read the HTML the server sends, so everything they need is written into that HTML by the server. The code is in `app/Seo`, `config/seo.php`, `resources/views/partials/seo.blade.php` and `App\Http\Controllers\SeoFilesController`.

## Public addresses

| What                 | Address                                                |
| -------------------- | ------------------------------------------------------ |
| Sitemap index        | `https://shop.resnetsystems.com/sitemap.xml`           |
| Robots file          | `https://shop.resnetsystems.com/robots.txt`            |
| Pages sitemap        | `/sitemaps/pages.xml`                                  |
| Categories sitemap   | `/sitemaps/categories.xml`                             |
| Products sitemaps    | `/sitemaps/products-1.xml`, `-2.xml`, ... (5,000 each) |
| Google Merchant feed | `/feeds/google-merchant.xml`                           |
| Share image          | `/images/og/aire-share.jpg` (1200 x 630, AIRE logo)    |

The site address comes from `SEO_SITE_URL`. If it is not set, production uses `https://shop.resnetsystems.com` and other environments use `APP_URL`. The brand is always `AIRE` and does not depend on `APP_NAME`.

## How a page gets its metadata

- `SeoDefaults` (global middleware) gives each request a fresh `App\Seo\Seo`. A page is **indexable only when its controller calls `Seo::page()`**. Every other page is `noindex, nofollow`.
- Private areas (admin, seller, cart, checkout, orders, settings, login and so on, see `config/seo.php`) and every error or empty answer also get an `X-Robots-Tag: noindex, nofollow` header, whatever the page says.
- `partials/seo.blade.php` is the only place that writes the title, description, robots, canonical, Open Graph, Twitter and JSON-LD tags. The client no longer sets titles of its own. On in-app navigation `app.tsx` copies the page's `seo` prop to the document.
- A `<noscript>` block repeats the visible content (heading, price, description, links) for crawlers that do not run JavaScript.

## Products

- One address per product: `/product/{id}-{slug}`. The id alone, a wrong or old slug, and the older `/products/{slug}` link all redirect with `301` to the current address, so renaming a product never loses its ranking.
- Archived products answer `410 Gone`. Products that are not published (pending, rejected, suspended shop) answer `404`.
- Titles are `Name - Buy Online in Uganda | AIRE` (at most 70 characters). If another published product has the same name, the shop name (and, if needed, the product number) tells them apart. Descriptions are built only from recorded facts: brand, the shop's own text, price, stock, shop and category.
- Open Graph uses the product's own first public photo. Photos of private request-only products are never used.
- JSON-LD: `Product` with `Offer` (or `AggregateOffer` when variants differ in price), `UGX`, availability, `Brand` and condition only when recorded, and `AggregateRating` **only when published reviews exist**. A `BreadcrumbList` is added.

## Categories

- `/category/{category}` and `/category/{category}/{type}` (for example `/category/fashion/bags`) are indexable when something is sold there. Empty ones stay `noindex`.
- Sorted, filtered, searched and price-range views are `noindex` and point their canonical at the clean page. Pagination keeps its own canonical.

## Sitemap and feed

- Only indexable, published products are listed, with `lastmod` (from `products.content_updated_at`, which changes only when something search engines see changes) and the photo.
- Results are cached and rebuilt when a product, photo, detail, variant, review, shop, user or category changes (`App\Seo\Version`).
- The Merchant feed lists published products that have a price and a photo. Brand and condition appear only when recorded; products without brand or SKU are marked `identifier_exists = no`. Shipping and return policies are **not** in the feed because Aire does not record them in a form Google accepts.

## Lifecycle

| Event                            | Result                                          |
| -------------------------------- | ----------------------------------------------- |
| Product approved                 | Page indexable, enters the sitemap and the feed |
| Product edited                   | Metadata follows the record, `lastmod` moves    |
| Product renamed                  | New address, old address `301`                  |
| Product unpublished or suspended | `404`, leaves the sitemap and the feed          |
| Product archived                 | `410`, leaves the sitemap and the feed          |

## What you must do outside the code

These need an account, so they were not done from the repository.

1. **Google Search Console**: add the property `https://shop.resnetsystems.com`, verify it (DNS record or HTML tag), then submit `https://shop.resnetsystems.com/sitemap.xml`. Use "URL inspection" on the home page and a product to request indexing.
2. **Bing Webmaster Tools**: add the site (or import it from Search Console) and submit the same sitemap.
3. **Google Merchant Center**: add the feed `https://shop.resnetsystems.com/feeds/google-merchant.xml` as a scheduled fetch, and enter the shipping and return settings in the Merchant Center itself.
4. **Link previews**: after deploying, ask Facebook's Sharing Debugger to "Scrape Again" for the home page and a product. WhatsApp keeps its own cache for a while; sharing the link with a new query (for example `?v=2`) shows the fresh preview at once.
5. **Production settings**: set `APP_URL=https://shop.resnetsystems.com` and `APP_NAME=Aire` in the production environment (not committed). `SEO_SITE_URL` is only needed if the public address ever differs from `APP_URL`.
6. **Analytics**: Aire BI does not send data to Google. If you want GA4, add its tag with approval, because it changes what is collected about visitors.

## Known limits

- The body of a page is drawn by JavaScript. Google runs JavaScript, and the head and the `noscript` copy carry the essentials, but server-rendered pages (SSR) would be stronger. That is a larger change and is not part of this work.
- Individual `Review` markup is not emitted; only the summary rating, and only when real reviews exist.
- Page speed was not measured against production from the repository. The product photo is loaded first (high priority, preloaded in the head), later photos load lazily, and photos are stored as WebP with thumbnails.
