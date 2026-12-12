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

## Listings in lists (needs approval)

Suppliers and brokers are independent traders. Every list (home rows, search, category
pages, recommendations) is a list of **trader listings**: a supplier's own offer of a product
and each buyable broker listing of it are separate cards, so one stored product can appear
under several shop names and prices. `App\Support\Marketplace\Offers` builds one query over
both (a `UNION` of the products in scope and the buyable broker listings), orders it, counts
it and pages it in the database, then reads the product records once. A page and its total
always agree. A broker cannot multiply a product: the database holds one listing for each
broker and product.

The order is decided by `OfferRanking::apply()`, chosen in `catalog.offers.ranking`. It
receives the listing rows (`product_id`, `listing_id`, `trader_id`, `price`, `seed`,
`recency`) and may join whatever a future policy needs (genuine traffic, impressions and
clicks, completed sales, ratings, reliability, a chance for new traders, a spread of
different products). A shopper's own sort (price, newest, biggest discount) replaces the
ranking.

The default `RotatingOfferRanking` is provisional: no signal, no weight, no standing for
supplier or broker. Listings are shuffled by a number that changes each day, which also
puts listings of one product in different places. It does not guarantee that two listings
of one product are never next to each other; a diversity rule is for the final policy.

The product page belongs to one trader. `/product/{id}` is the supplier's; the link
`/product/{id}?brokerListingId={id}` is that broker's. The page shows only that trader's
price, and the trader goes with the item to the cart and on to the order. If the listing in
a link can no longer be bought the page says so and offers no purchase: nobody is swapped in.

## Earning terms and broker limits

The supplier sets, on each product: the earning model (`markup` or `commission`), the
percentage (the most a broker may add, or the commission), the most brokers, and whether
each broker needs approval (`products.broker_earning_model`, `broker_earning_percent`,
`max_brokers`, `broker_requires_approval`). A listing records the terms it was accepted
under (`earning_model`, `commission_percent`, `markup_percent`) and sells only while they
still match the product's.

- **Markup:** the broker sets a price from the supplier's price up to the lowest of the
  platform cap, the partnership's limit and the product's limit. Earning = markup.
- **Commission:** the customer pays the supplier's price. Earning = gross × commission.
  Supplier net = gross − platform charge − commission. Never both models on one sale.
- **Orders** keep `broker_earning_model`, `broker_commission_percent` and
  `broker_markup_percent` as sold; ledgers and settlements use the stored amounts.
- **Limit:** `BrokerListingService` locks the product row, counts places (active and
  paused only), and refuses a request when none is free. A request waiting for approval holds
  no place, so it cannot block others; approval checks the limit again under the same lock.
  Ending frees a place; a pause or a stock shortage does not. A lowered limit removes nobody. The platform's usual
  number (5) and highest (20) are settings changed by the superadmin.
- **Changed terms:** `termsChanged()` audits the change and notifies each broker whose
  listing no longer matches. The listing stops selling until the broker accepts.

## Screens

Supplier Centre → Brokers: every product of the supplier, 20 per page, searched and filtered
(waiting, full, over, open, markup, commission) in the database through
`/seller/centre/broker-products`, with places, brokers, and Approve, Decline and Remove. Product form: earning terms under Delivery and broker settings. Broker Centre: the
earning model, potential earning, places left and approval need before choosing; Accept
new terms; Stop selling. Admin Centre → Broker Listings: terms, places and products over
their limit; Settings holds the two limits (audited).

## Links

Card and shared links are `/product/{id}?brokerListingId={id}`. The product page opens on
that broker's offer while it can still be bought; the listing id travels with the cart item
to the order, which keeps the broker, the price and the earning.
