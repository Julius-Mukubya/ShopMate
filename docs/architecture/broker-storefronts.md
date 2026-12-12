# Broker storefronts and offers

A broker is an independent trader. Shoppers can find a broker's offers in the
marketplace, next to the supplier's, and can visit and search the broker's own shop.

## One product record

A broker never owns a product or stock. A `broker_listings` row is only a price and an
identity laid over the supplier's product. Stock, photos, description, reviews and
delivery stay with the supplier, and an order still goes to the supplier to fulfil.

## What is public

`App\Support\BrokerOffers` is the one place that decides. An offer is public only if
`BrokerPricingService::isListingSellable()` allows buying it (active listing, approved
partnership on markup terms, price inside the current cap, broker in good standing,
product published and resellable) and the product is not out of stock. Nothing there
adds a financial rule.

## Where offers appear

| Surface                                | What is shown                                      |
| -------------------------------------- | -------------------------------------------------- |
| Home rows, `/products`, category pages | The supplier card, then up to N broker offer cards |
| Related products on a product page     | The same                                           |
| Product page                           | Every eligible offer, with a "Buy from" choice     |
| `/brokers`, `/brokers/{id}`            | The broker directory and each broker's storefront  |
| Header search                          | Brokers matching the typed name                    |

Broker cards use the same card as supplier cards. They show the broker's name (tagged
"Broker") and the broker's selling price, and open `/product/{id}?brokerListingId={id}`.
That link is the existing sharing link, so shared and promotional links still work. The
product page opens on that broker's offer while it can still be bought, and falls back to
the supplier's offer otherwise. The chosen listing id goes to the cart and checkout as
before, so the broker, the price and the earning are kept to the order.

## Fair visibility (needs approval)

To stop repeated listings of one product from filling a page:

- A supplier's own card always shows. Brokers are added, never swapped in.
- At most `catalog.broker_offers.per_product` offers (default 1, env
  `BROKER_OFFERS_PER_PRODUCT`) are shown for a product in a list.
- Which broker is shown rotates by day, so every eligible broker takes a turn. There is
  no weight for price, sales or age.

This rule is a proposal: it has not been approved as marketplace policy.

## Broker identity

Brokers have no profile table yet, so a storefront shows the account name and an initial.
A bio, logo, cover image or custom address would need a schema change and approval.
