# Broker storefronts and offers

A broker is an independent trader. Shoppers find a broker's products in the marketplace
next to suppliers', and can visit, search and review the broker's own shop.

## One product record

A broker never owns a product or stock. A `broker_listings` row is only a price and an
identity laid over the supplier's product. Stock, photos, description and delivery stay
with the supplier, and the supplier still fulfils every order. Cards, the product page
and the order say who sold it and who delivers it.

## The shop (`broker_profiles`)

The table was created by broker onboarding (`display_name`, `slug`, `bio`, `status`). This
work adds `logo_path` and `cover_path` and nothing else.

- A broker edits the shop name, description, logo and cover in **Broker Centre → My Shop**
  (`POST /broker/shop`, `BrokerShopService`). Pictures are re-encoded like banners and
  stored under `brokers/` on the catalogue disk; replaced files are deleted.
- The address (`/brokers/{slug}`) is made once from the first name and never changes, so
  shared links last. `/brokers/{id}` (the first version of these links) redirects to it.
- Every broker gets a shop the moment they become one, by any route (an approved
  application, `shopmate:assign-role`, an admin workflow or a seeder): `BrokerShopObserver`
  calls `BrokerProfile::forBroker()`, which only creates a missing shop. An approved
  application writes its own shop (named after the application) first.
- `php artisan shopmate:backfill broker-profiles` gives a shop to any broker that has none.
  It can be run again at any time and never changes a shop that exists.
- A broker in good standing (`User::activeBroker()`) keeps a public storefront even when
  nothing is on sale. A suspended broker's shop is not found.
- Customers review a broker once for each delivered order made through them
  (`broker_reviews`, unique on `order_id`).

## What is public

A listing is shown only if it is sellable: active, on an approved partnership with markup
terms, priced within the supplier's and the platform's cap, the broker in good standing,
the product published and resellable. `BrokerPricingService::isListingSellable()` is the
rule for one listing in PHP; `BrokerListing::sellable()` is the same rule in SQL, and a test
compares the two. `BrokerListing::buyable()` adds stock in SQL (`Product::inStock()`, equal to
`totalFreeStock() !== 0`: untracked counts as available, live holds are subtracted, archived
variants are ignored). The directory, storefronts and their counts use `buyable()`, so a
page, its total and the number of pages always agree.

## Visibility in lists (needs approval)

Every list shows one card per product, so page sizes do not change. Which offer stands for
the product (the supplier's or a broker's) is decided by `App\Support\Marketplace\OfferRanking`,
chosen in `catalog.offers.ranking`. Nothing favours the supplier.

The default, `RotatingOfferRanking`, is provisional: it uses no signal and no weight, and
every offer takes the first place in turn, moving on each day. It is a placeholder. To
reward activity, genuine traffic, completed sales or customer satisfaction later, write a
new strategy that reads those figures and set it in config; no page changes. The product
page lists every offer under **Buy from**. `catalog.offers.per_product` (default 1) sets
how many offers of one product a list may show.

## Links

Card and shared links are `/product/{id}?brokerListingId={id}`. The product page opens on
that broker's offer while it can still be bought; the listing id travels with the cart item
to the order, which keeps the broker, the price and the earning.
