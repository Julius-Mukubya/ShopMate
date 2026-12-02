# ShopMate — Marketplace UI Guide (for your editor / AI assistant)

> Paste this file into your editor (e.g. as `AGENTS.md`, `.cursorrules`, `CLAUDE.md` or `docs/ui-guide.md`) so every screen follows the same rules.

Context: multi-vendor marketplace (local shops in Uganda, prices in UGX, mobile-first shoppers, often on slow/expensive data).

---

## 1. Reference platforms — what to borrow

| Platform                   | Borrow this                                                                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Jumia**                  | Local trust cues: "Pay on delivery", delivery-to-town estimate, official-store badges, flash-sale rows                                  |
| **Amazon**                 | Product page structure: gallery left, buy box right (price, stock, delivery, Add to cart, Buy now), reviews summary with star breakdown |
| **Etsy**                   | Shop pages as first-class: shop banner, owner story, rating, "Message seller", favourite shop                                           |
| **Shopee / Temu**          | Mobile bottom nav, sticky Add-to-cart bar, category icon strip, fast-loading cards                                                      |
| **Airbnb**                 | Calm whitespace, rounded cards, one strong accent colour, very clear filters                                                            |
| **Apple Store / Allbirds** | Minimal checkout, few steps, big tap targets, clear order summary                                                                       |
| **Glovo / Jiji**           | Location-first browsing ("Near me"), WhatsApp/phone contact with seller                                                                 |

---

## 2. What your current homepage does well (keep)

- Search bar front-and-centre with location picker.
- Category sidebar + icon strip.
- Product cards show price, shop, location, rating, stock warning ("Only 3 left").
- "Discover local shops" row — this is your differentiator. Make it bigger.
- Trust strip above footer (independent shops, delivery, help).

## 3. What to fix / remove

1. **Too many identical product rows.** New arrivals, Electronics, Fashion, Home, Discover more all look the same → endless scroll. Keep max 4 rows on home, then "See all products".
2. **Broken / placeholder images** (alt text showing, coloured shapes). Never ship a card without a real photo — hide it or use a neutral product silhouette. Enforce a min image rule for sellers.
3. **Repeated banners** ("Explore fashion", "Find electronics") add noise. Keep one promo band.
4. **Hero is weak**: generic "Find your next great deal". Say what's unique: _"Shop from trusted local stores across Uganda — delivered to you."_
5. **Tiny text** on cards (shop name, location) — min 12px, contrast ≥ 4.5:1.
6. **"+" button on cards** is ambiguous. Use a cart icon or "Add" label; show toast "Added to cart · View cart".
7. Top link row (Categories, All products, New arrivals, Discover shops, Request a product) duplicates the sidebar — keep 3–4 max.
8. Remove anything that doesn't help buying: decorative carousels that auto-rotate fast, popups on first visit, newsletter modals.

---

## 4. Must-have features (seamless experience)

### Discovery

- Search with **autocomplete**, recent searches, typo tolerance, and results grouped (products / shops / categories).
- Filters: price range, location/district, delivery available, rating, in stock, condition (new/used). Filters stay in the URL.
- Sort: relevance, newest, price low→high, nearest.
- "Near me" / location set once and remembered.

### Product card (one consistent component)

- 1:1 or 4:5 image, lazy-loaded, fixed aspect ratio (no layout jump).
- Name (2 lines max), price in **bold UGX with thousands separators** (UGX 240,000), old price struck through if discounted.
- Shop name + verified tick, town.
- Rating ★ 4.5 (23). Stock badge only when low.
- Wishlist heart top-right, Add button bottom.

### Product page

- Swipeable gallery + zoom.
- Buy box: price, variants (size/colour as chips, not dropdowns), quantity, stock, delivery estimate to the user's town, delivery fee.
- Primary **Add to cart**, secondary **Buy now**; sticky on mobile.
- Seller card: name, rating, response time, "Visit shop", "Chat / WhatsApp".
- Returns policy in one line. Reviews with photos. "More from this shop" + "Similar items".

### Cart & checkout

- Cart grouped **by shop** (each shop ships separately) with per-shop delivery fee.
- Guest checkout allowed; sign-in optional.
- Max 3 steps: Delivery → Payment → Review. Progress indicator.
- Payments: **MTN Mobile Money, Airtel Money, card, Cash on delivery.**
- Phone number as primary identifier (not email). Auto-format +256.
- Save address; pick from map or district/area list.
- Clear total before paying: items + delivery + fees. No surprise costs.
- Confirmation page + SMS/WhatsApp receipt + order tracking link.

### Trust

- Verified seller badges, real reviews, buyer protection message, visible returns policy, contact/help always one tap away.

### Account

- Orders with status timeline, wishlist, saved addresses, followed shops, request-a-product history.

### Seller side (separate area)

- Simple product upload from phone: photos first, then title/price/stock. Image quality checks.
- Orders inbox, payouts, stock alerts.

---

## 5. Mobile-first rules

- Bottom nav: Home · Categories · Search · Cart (badge) · Account.
- Tap targets ≥ 44px. Thumb-reachable primary actions.
- 2-column product grid on phone, 4–5 on desktop.
- Sticky search on scroll.
- Works on slow 3G: compressed WebP images, skeleton loaders, no heavy video on home.

## 6. Visual system

- One brand colour (your blue) for primary actions only; neutral greys elsewhere; one accent (e.g. orange) for deals/discounts; green for success/in-stock; red for errors only.
- Font: one sans family (Inter / Plus Jakarta Sans). Sizes: 12 / 14 / 16 / 20 / 24 / 32.
- 8px spacing scale, 12–16px card radius, soft shadows on hover only.
- Consistent icon set (Lucide).
- Empty states with illustration + action ("No results — request this product").

## 7. Don'ts

- ❌ Forced sign-up before browsing or checkout.
- ❌ Hidden delivery fees revealed at the last step.
- ❌ Auto-playing carousels faster than 5s / carousels as the only nav.
- ❌ Dropdowns for sizes/colours (use chips).
- ❌ Placeholder or mismatched images.
- ❌ More than one primary button per screen section.
- ❌ Infinite scroll without a footer reachable.
- ❌ Popups on first load.
- ❌ Fake urgency (fake timers, fake "12 people viewing").

## 8. Recommended homepage order

1. Header: logo · search (with location) · cart · account
2. Hero: value proposition + 1 CTA + secondary "Sell on ShopMate"
3. Category icon strip
4. Deals / Flash sale (1 row)
5. Discover local shops (featured, larger cards)
6. Recommended for you / Trending near you (1–2 rows)
7. Trust strip (pay on delivery, verified sellers, easy returns)
8. Seller CTA band
9. Footer

## 9. Prompt to give your editor's AI

```
Follow docs/ui-guide.md for every UI change. Build a mobile-first multi-vendor
marketplace. Use one shared ProductCard component, prices formatted as
"UGX 240,000", cart grouped by shop, 3-step checkout with Mobile Money (MTN,
Airtel), card and cash on delivery, guest checkout, filters synced to the URL,
skeleton loaders and lazy WebP images. Never render a product without an image.
```
