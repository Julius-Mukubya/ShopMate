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
- A `<noscript>` block in the HTML repeats what the page already shows, for crawlers that do not run JavaScript: the home page (`App\Seo\HomeSeo`: what AIRE is, categories that have products, products on show), categories, products, the shops list and the Help Centre. It is not drawn over the page, so visitors see nothing extra and the page keeps its single visible heading. The Help Centre text comes from `App\Support\HelpContent`, shared by the page and the HTML, so they cannot differ.
- The brand shown to the browser (`name` in the page data) is `config('seo.brand')`, so a wrong `APP_NAME` in the environment cannot show another name.

## Products

- One address per product: `/product/{id}-{slug}`. The id alone, a wrong or old slug, and the older `/products/{slug}` link all redirect with `301` to the current address, so renaming a product never loses its ranking.
- Archived products answer `410 Gone`. Products that are not published (pending, rejected, suspended shop) answer `404`.
- Titles are `Name - Buy Online in Uganda | AIRE` (at most 70 characters). If another published product has the same name, the shop name (and, if needed, the product number) tells them apart. Descriptions are built only from recorded facts: brand, the shop's own text, price, stock, shop and category.
- Descriptions are made of complete sentences only (`ProductSeo::compose`): the lead, then as many of the seller's own sentences as fit, then price and stock, shop and category. A sentence that does not fit is left out whole, never cut. `Seo::describe` also ends at a sentence.
- Brand: the recorded brand is used, and a spelling slip is put right from the product's own name (a brand one or two letters from a word in the name, such as "Hicense" in "Hisense 55 inch TV", is shown as "Hisense", on the page and in the markup). Placeholders such as "Generic" or "Unbranded" are not brands and are left out of the markup. A brand that matches nothing in the name is kept as recorded. Correct the record itself in the product's details when you can.
- Open Graph uses the product's own first public photo. Photos of private request-only products are never used.
- JSON-LD: `Product` with `Offer` (or `AggregateOffer` when variants differ in price), `UGX`, availability, `Brand` and condition only when recorded, and `AggregateRating` **only when published reviews exist**. A `BreadcrumbList` is added.

## Categories

- `/category/{category}` and `/category/{category}/{type}` (for example `/category/fashion/bags`) are indexed by what they hold, with one rule shared by the page and the sitemap (`CategorySeo::worthIndexing`, `typeWorthIndexing`):
    - a list needs at least `seo.listing.min_products` products (`config/seo.php`, 2): a list of one is only that product's page again;
    - a type must also hold fewer products than its category, because a type that holds all of them only repeats the category.
- Lists that do not qualify stay open to visitors and are `noindex, follow` (their links still count), and leave the sitemap. They qualify on their own as products are added; nothing is deleted or switched by hand.
- Descriptions and the server text are built from the real contents (count, price range, first product names, the types in use), so no two categories read alike. Nothing is added to the visible category page.
- Sorted, filtered, searched and price-range views are `noindex, nofollow` and point their canonical at the clean page. Pagination keeps its own canonical.

## Sitemap and feed

- Only indexable, published products are listed, with `lastmod` (from `products.content_updated_at`, which changes only when something search engines see changes) and the photo.
- Results are cached and rebuilt when a product, photo, detail, variant, review, shop, user or category changes (`App\Seo\Version`).
- The sitemap lists only what the pages themselves report as indexable and canonical. A test fetches every listed address and checks that it answers 200, is `index` and names itself as canonical.
- The Merchant feed lists published products that have a price and a photo. Brand and condition appear only when recorded; products without brand or SKU are marked `identifier_exists = no`. Shipping and return policies are **not** in the feed because Aire does not record them in a form Google accepts.

## Lifecycle

| Event                            | Result                                          |
| -------------------------------- | ----------------------------------------------- |
| Product approved                 | Page indexable, enters the sitemap and the feed |
| Product edited                   | Metadata follows the record, `lastmod` moves    |
| Product renamed                  | New address, old address `301`                  |
| Product unpublished or suspended | `404`, leaves the sitemap and the feed          |
| Product archived                 | `410`, leaves the sitemap and the feed          |

## robots.txt

`public/robots.txt` is part of the code. The web server answers a file in `public/` before Laravel is asked, and `deploy/remote.sh` only adds to the top level of `public/` (it mirrors with delete only `app bootstrap config database resources routes vendor public/build`), so a file deleted from git stays on the server. An old empty `robots.txt` therefore survived the move to the generated one. Shipping a tracked file replaces it at the next deployment. The route in `SeoFilesController::robots()` remains for environments without the file, and a test keeps the file identical to what the route would serve for the production address. After changing `config/seo.php` (the `disallow` list), regenerate the file from the route and commit both.

## What you must do outside the code

These need an account, so they were not done from the repository.

1. **Google Search Console**: add the property `https://shop.resnetsystems.com`, verify it (DNS record or HTML tag), then submit `https://shop.resnetsystems.com/sitemap.xml`. Use "URL inspection" on the home page and a product to request indexing.
2. **Bing Webmaster Tools**: add the site (or import it from Search Console) and submit the same sitemap.
3. **Google Merchant Center**: add the feed `https://shop.resnetsystems.com/feeds/google-merchant.xml` as a scheduled fetch, and enter the shipping and return settings in the Merchant Center itself.
4. **Link previews**: after deploying, ask Facebook's Sharing Debugger to "Scrape Again" for the home page and a product. WhatsApp keeps its own cache for a while; sharing the link with a new query (for example `?v=2`) shows the fresh preview at once.
5. **Production settings**: set `APP_URL=https://shop.resnetsystems.com` and `APP_NAME=Aire` in the production environment (not committed). `SEO_SITE_URL` is only needed if the public address ever differs from `APP_URL`. The page no longer depends on `APP_NAME` for the name it shows, but mail and notification senders still do.
6. **Support address**: the footer, the Help Centre and the broker pages still show `support@shopmate.ug`. Replace it with the AIRE support address you want shoppers to use (`resources/js/data/footer-content.ts`, `help` text in `App\Support\HelpContent`, and two other pages). It is a business decision, so it was not changed.
7. **Data quality**: correct brand spellings, and add specifications, the condition and a fuller description to each product through the product form. Search engines weigh the real content of these pages, and the code cannot supply it.
8. **Analytics**: Aire BI does not send data to Google. If you want GA4, add its tag with approval, because it changes what is collected about visitors.

## Known limits

- The body of a page is drawn by JavaScript. Google runs JavaScript, and the head and the `noscript` copy carry the essentials, but server-rendered pages (SSR) would be stronger. That is a larger change and is not part of this work.
- Individual `Review` markup is not emitted; only the summary rating, and only when real reviews exist.
- Page speed was not measured against production from the repository. The product photo is loaded first (high priority, preloaded in the head), later photos load lazily, and photos are stored as WebP with thumbnails.
