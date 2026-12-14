# Aire BI

Aire BI is the Super Admin's business intelligence and market analytics area. It lives inside the Super Admin Centre as one item, **Aire BI**, with its own internal navigation of 16 sections. It reads business records; it never changes an order, payment, commission, settlement, checkout rule, request rule, ranking or homepage rule.

## Access and safety

- Every route is under `admin/bi/*` behind the `role:superadmin` middleware. Other roles get 403, guests are redirected or get 401. Rate limits: reads 90/min, writes 20/min, export requests 10/min, downloads 30/min.
- Settings changes, spend entries, export requests and downloads are written to the admin activity log (`AdminAction`). Settings changes require a reason.
- Reports show aggregates. Exports contain figures, not contact details or message contents. Private request-only products and offers are never recorded as analytics events.

## Architecture

| Piece                      | Where                                                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Metric and event catalogue | `App\Analytics\Catalogue` (single source of definitions, shown in the app under Data health, Metric definitions)                                                                |
| Period, filters, SQL       | `Period` (Africa/Kampala days, comparison periods), `Filters` (allow-listed), `Sql` (SQLite and MariaDB), `OrderQuery`                                                          |
| Sections                   | `App\Analytics\Reports\*` (one class per section, registered in `Modules`). They return tiles and blocks as plain data.                                                         |
| Recording                  | `Identity` (first-party cookies, privacy signals, bots, staff), `Recorder` (validated, deduplicated events), `Capture` (authoritative server events and order attribution)      |
| Storage                    | `analytics_events`, `analytics_sessions`, `analytics_attributions`, `analytics_daily`, `analytics_insights`, `analytics_marketing_spend`, `analytics_runs`, `analytics_exports` |
| Jobs                       | `Aggregator`, `InsightEngine`, `Backfill`, `Retention`, `Exporter`, `Jobs\GenerateExport`                                                                                       |
| Screen                     | `resources/js/components/admin-centre/modules/bi/*`, browser tracker `resources/js/lib/analytics.ts`                                                                            |

Analytics tables are separate from authoritative data. Money and order figures are read from the orders (using their saved snapshots of price, fee and category at the time of sale) and from the ledger, never recomputed from current prices or rates.

## Events

Client events (page_view, product_impression, product_click, banner_impression, banner_click, campaign_view, feature_used) arrive in batches at `POST /a/e` (16 KB limit, 30 events). Only catalogued events and their allow-listed details are stored; everything else is discarded. Server events (product_view, shop_view, search, wishlist and cart changes, checkout_started, order_placed/paid/delivered/cancelled, registration, request_created) are recorded by the server after the database commit, with a natural dedupe key, so a repeat never counts twice. A failure in analytics is caught and never affects shopping or checkout.

## Privacy

First-party cookies `aire_vid` and `aire_sid` hold random ids. There is no fingerprinting. Do Not Track and Global Privacy Control are respected (setting), bots are ignored, and staff traffic is stored as internal and excluded from reports. Search terms are cleaned of emails, links and phone numbers. Collection can be switched off in Settings; business records are unaffected.

## Attribution

Each order gets one attribution row (first and last touch, device, new-customer flag) from the visitor's sessions inside the attribution window. Sources: UTM parameters, trader `ref` links, referrer host, otherwise direct. A direct visit never replaces a known source. CAC and ROAS appear only where spend was entered for that source and campaign.

## Historical data

`php artisan bi:backfill` gives older orders an attribution row with source "unknown". It never invents visits, views or searches; behaviour before tracking began is not available and reports say so.

## Aggregation, insights, retention

- `bi:aggregate` rebuilds the daily summary per day inside a transaction (safe to repeat; continues from the last finished day). Reports read events directly, so figures are correct even if it has not run.
- `bi:insights` runs the transparent rules in `InsightEngine::RULES` with the minimum-sample and threshold settings. Insights store their evidence and keep acknowledged or dismissed state.
- `bi:prune [--dry-run]` removes only analytics working data past retention: raw events (only for days already summarised), sessions, dismissed insights, expired export files, old run history. It never touches orders, payments, refunds, ledger, settlements or order attribution. Every run is recorded.

## Production commands (not run by this change)

```bash
php artisan migrate --force
php artisan bi:backfill --dry-run
php artisan bi:backfill
php artisan bi:aggregate
php artisan bi:insights
php artisan bi:prune --dry-run
php artisan queue:restart
```

The scheduler (`php artisan schedule:run` every minute) runs `bi:aggregate` hourly, `bi:insights` daily and `bi:prune` weekly. Exports for a long period run on the database queue and need a queue worker (see Exports and [scheduler-gap.md](scheduler-gap.md)).

## Exports

CSV, Excel (.xlsx) and a print view. An export for a period of 31 days or less is built during the request. A longer period (or "all time") is put on the Laravel database queue (`GenerateExport`, one at a time through `WithoutOverlapping`, 5 minute timeout), so it never holds a web process; it shows as queued on the Reports page until a worker builds it. Any cell starting with `=`, `+`, `-`, `@`, tab or return is written as text with a leading apostrophe. Files are stored privately, are downloadable only by the Super Admin, and expire after the configured number of days.

## Limits

- Delivery charges are not recorded on orders or deliveries (an order holds the merchandise value only), so the reports show merchandise value and say that delivery charges are unavailable. No delivery pricing was added.
- Stock-out duration is measured from the stock movements the inventory workflows already record (a movement to zero, then the next restock). Stockouts before movements were recorded cannot be measured and are not estimated.
- Customer geography below the delivery city is not recorded.
- Behavioural figures start when tracking started. Orders placed earlier have an unknown source.
- Map views are a plain outline grid; no map service is used.

## Collection controls

Settings, Collection controls lets the Super Admin switch the whole collection off, and switch off these behavioural groups one by one: page visits, products and shops, homepage, searches, wishlist/cart/checkout, feature usage and product requests (`disabled_groups`). Order and sign-up events come from authoritative records and cannot be switched off. Every change is validated, saved and written to the activity log with the reason. Switching a group off only stops recording it: orders, money and marketplace behaviour are unaffected, and existing events expire under retention. Do Not Track and Global Privacy Control are still respected.

## Removing a marketing spend figure

Marketing spend is an analytics input typed by the Super Admin; it is not a financial record. Removing one needs a reason, deletes only that row, and writes the full previous entry (source, campaign, amount, date, note, who entered it and when), the administrator, the time and the reason to the activity log.

## Business acquisition

The Business view "Onboarding and growth" reads `supplier_applications` (suppliers and brokers share it, told apart by `kind`): applications submitted, approved, rejected, approval rate, average days from submission to decision, new shops and new broker profiles, and daily submissions. It does not use registration events, so nothing is counted twice.

## Resources and operating limits

Measured on MariaDB 11.4 with synthetic events (about 32-character visitor and session ids, six secondary indexes):

| Raw events | Data    | Indexes | Total       |
| ---------- | ------- | ------- | ----------- |
| 10,000     | 2.5 MB  | 6.3 MB  | about 9 MB  |
| 100,000    | 20.6 MB | 57.8 MB | about 78 MB |

Plan on about 0.8 KB per event including indexes. Search terms and `meta` add a little. A shop with 5,000 events a day keeps about 0.9 million raw events in the default 180 days (about 700 MB). Sessions are about 0.3 KB each; daily summaries are a few hundred rows a day.

| Item                        | Default                                                                                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Raw events kept             | 180 days (30 to 730), and only for days already summarised                                                                                                               |
| Sessions                    | 365 days                                                                                                                                                                 |
| Daily summaries             | Kept (small); never pruned                                                                                                                                               |
| Dismissed insights, exports | 365 days, 7 days                                                                                                                                                         |
| Run history                 | 365 days                                                                                                                                                                 |
| Browser ingestion           | 16 KB and 30 events per request, 180 requests a minute per client                                                                                                        |
| Super Admin requests        | Reports 90, searches 20, exports 10 and downloads 30 a minute                                                                                                            |
| Aggregation                 | Hourly; catches up at most 31 days per run, so a long gap is cleared over several hours. Reports read events directly, so a dashboard request never triggers aggregation |
| Insights                    | Daily at 06:00                                                                                                                                                           |
| Pruning                     | Weekly, deleting 5,000 rows at a time per table. Always run `bi:prune --dry-run` first                                                                                   |
| Backfill                    | Reads orders 500 at a time and only adds missing attribution rows; safe to repeat                                                                                        |
| Scheduled tasks             | All three use `withoutOverlapping`, so a slow run is never started twice                                                                                                 |
| Queue                       | One worker (`php artisan queue:work`) on the database queue. Only long-period exports use it; one export runs at a time and the job times out after 5 minutes            |

Memory: report queries aggregate in the database and keep at most a few thousand rows in PHP (lists are capped, for example 50,000 buyers and 5,000 stockout rows). A 512 MB PHP limit is enough. If exports and marketplace jobs ever compete, start a second worker; nothing else needs to change.

Stock availability: the inventory workflows already write every stock change to `inventory_movements` with the balance after it, so stockout counts and durations need no extra event collection.

## Dashboard layout

Every page opens straight into its dashboard with a sensible default period and view; nothing has to be chosen first. Navigation is described under "Sidebar navigation"; there is no second menu inside the page.

A dashboard has a heading and purpose, the shared controls (reporting and comparison period, the section's analysis dropdown and its three or four most relevant filters, with the rest behind "More filters"), at most four headline figures (the rest under "More figures"), then charts, then the detailed tables under "Detailed figures".

- **Trends** are line charts with the comparison period as a dashed line. Sections with several series share one chart with a Metric dropdown, and the Time grouping dropdown sits in the chart.
- **Comparisons** of entities are bar charts with a value axis. "Compare items" is a searchable multi-select over the items in the chart; with nothing chosen the top ten are shown. Hours, weekdays and bands are columns drawn in their natural order (`shape: sequence`).
- **Distributions** are doughnuts only where the parts add up to a whole (Financial: by category, payment method, order status, and the recorded allocation of order amounts; Sales: value, orders or units by the chosen dimension). A "Show as" dropdown switches to bars.
- Tables with no other chart on the dashboard are charted too: any numeric column can be the measure, and rows can be picked for comparison.
- Funnels and heatmaps keep their own charts.
- **Readings** under each chart (`describe.ts`) are written in the browser from the figures drawn, so they change with every dropdown. They state what the figures show (totals, shares, highest and lowest, change against the comparison period) and never a cause. A chart with no data says so.

The report services still return the same blocks; additions are the `distribution` block, a `shape` on bars and a `headline` flag on tiles. No financial rule, calculation or filter changed.

## Sidebar navigation

The dark-blue Super Admin sidebar is the only primary navigation. "Aire BI" is an expandable parent with twelve expandable groups and 48 destinations (the registry is `resources/js/components/admin-centre/modules/bi/pages.ts`; the menu is `bi-nav.tsx`):

- Executive Overview; Geographic Intelligence; Sales Intelligence; Product and Category; Customer Intelligence; Business Intelligence; Time and Seasonal; Marketing Intelligence; Market Demand; Financial Intelligence; Platform and Operations; Insights and Reports.
- Each destination has its own address, `?section=bi&record=<page>`, and opens its default dashboard. Period, comparison and counting basis carry across pages; filters carry where the next report offers them.
- The group holding the open page expands and the page is highlighted. The collapsed sidebar shows only the Aire BI icon (it opens the first page); the mobile drawer shows the same menu. The open or folded state is remembered in the browser.
- A page chooses a report module, a starting view and, for some, preset filters (supplier, broker and shop performance are the business report filtered by type). Its "Analysis" dropdown offers the other views that belong with it, so every view of every report is reachable from some page. `AireBiTest` checks that the registry names real reports and views and that none is orphaned.
- Old addresses (`?section=bi&m=sales`) open the page that now holds that report. Global search lists every page.

New views added for these pages reuse the existing report services: executive growth; sales overview, trends and order outcomes; regional product demand; days of the week and month; customer acquisition; revenue and platform charges; earnings and settlements; platform visits and devices.

## Geographic data

Four places are never mixed, and each page says which it uses:

- **Customer current location** (Customers now, Compare the four locations): where a person was when they chose to share their device location. See "Location capture" below.
- **Registration location** (Customer Locations): the default saved address district, and a one-time snapshot taken at sign-up if the person shared their location within a day of creating the account.
- **Delivery destination** (Regional Performance, Compare): kept on each order. The delivery city typed at checkout is on every order, and the optional destination (a confirmed device position, or directions typed in words) is stored as that order's own snapshot. It is never copied from the registration or the current location, and changing an address later does not change past orders. Capital letters and surrounding spaces are ignored, so "kampala" and "Kampala " are one area; different spellings stay separate and are never merged by guesswork.
- **Business location**: the district the supplier or broker registered (shops may also have coordinates; they are drawn on a plain outline grid).

Compare the four locations puts them side by side per area name. A delivery "city" and a "district" are different kinds of name, so rows match only where the text matches exactly. Nothing is invented: a place that could not be named is "Not resolved". No map service or map dependency is used. Delivery charges remain "not recorded".

## Location capture

- **Consent:** a dismissible "Enable location" banner (shown under the storefront header; "Not now" is remembered for 30 days) and a panel in Settings > Addresses to enable later, review the saved area and delete it. Only the button opens the browser's own permission dialog. Browsing is never blocked, and it is never requested continuously: one reading per request, at most one saved capture every six hours per person.
- **Endpoint:** `GET/POST/DELETE /location/device`. Replies carry the area only, never coordinates. Do Not Track and Global Privacy Control are honoured when the Aire BI setting for privacy signals is on.
- **Storage:** `customer_locations` (kind `current` or `registration`). Coordinates are rounded to about 100 m and are set to null after `location_precise_days` (default 30, set in Aire BI settings) by `bi:prune`; the derived area is kept. Analytics, reports and exports read areas only. The delivery pin on an order keeps its coordinates (rounded to about 1 m) with the order for delivery operations; they are not read by any report.
- **Place names:** by default **no outside service is called**, so a capture is stored as `unresolved` and no name is invented. Setting `GEOCODER_URL` (for example a self-hosted Nominatim) makes the server send the rounded coordinates to that service to name the district, town and division. **That shares location data with the service's operator and needs a business decision first; leave it empty until it is made.** The browser never calls a mapping service.
- **Not claimed:** this is not a legal compliance statement. The wording of the prompt, the retention periods and the use of a place-name service should be reviewed against the applicable data protection requirements before launch.
- **Limits:** no map is drawn at checkout, so a pinned position cannot be dragged; the typed district is the alternative. A signed-in person's captures are linked to their account for deletion and to the 24 hour registration snapshot only.

## Delivery destination at checkout

Checkout offers two ways to say where an order goes, both optional and both for that order only:

- **Use my current location:** the browser's own permission dialog opens, the position and its accuracy are shown, and the customer must tick "This is where the order should be delivered". A position that is not confirmed is not saved (the page sends none, and the server refuses a position without confirmation). Directions for the rider may be added.
- **Enter location manually:** the customer writes the place in words (street, landmark, nearby building). It is stored exactly as typed (up to 1,000 characters) and never turned into coordinates.

The order keeps `delivery_latitude`, `delivery_longitude`, `delivery_accuracy_m`, `delivery_note`, `delivery_confirmed_at` and `delivery_location_source` (`gps` or `manual`). They are never taken from, or rewritten by, the customer's registration address or current location. Permission denied, location unavailable, timeout and a browser without geolocation each show a message and leave manual entry available; browsing is never blocked.

**Who can see it and how it is shared:** only the customer and the supplier fulfilling that order (the same people who already see the delivery address) receive the destination, on the order page and in the Supplier Centre order list. A different supplier gets a 403 for the order. Each destination carries a standard map link (`https://www.google.com/maps?q=LATITUDE,LONGITUDE`, built from the saved position), an "Open in maps" button, a WhatsApp link (`https://wa.me/?text=...` with the order number, the map link and the directions), the native Web Share sheet where the browser supports it, and a copy button. Typed destinations are shared as text only. Coordinates are not in public pages, reports or exports; Aire BI reads districts.

## Behavioural history after pruning

Raw events are pruned after the retention period (180 days by default). Counts per day survive in `analytics_daily`. Each page that reads raw events keeps its detailed tables for the retained days, and `App\Analytics\History` adds whole-period counts under them when the period reaches back past the cut-off. It reads raw events for the days that still have them and the daily summary for the days that do not, never both for one day, and says where the detail starts.

- Pages with a history: platform usage (devices, hours, weekdays, features), traffic sources, banners and campaigns, time patterns, product views, carts and wishlists, business traffic, categories, customer funnel and overview steps, searches, product requests and shopper areas. The summary keeps event counts split by source, term, product, seller, broker, banner, campaign, category, device, placement, feature, Kampala hour, Kampala weekday and shopper area.
- Daily unique visitors are for that day only and are never added together. People, conversion rates and funnel-by-session figures cannot be rebuilt for days that have only a summary, and the history blocks ignore filters; each says so.
- "All available data" starts at the earliest order, raw event or summarised day.
- Aggregation rebuilds a day whole in one transaction (idempotent) and every run rebuilds the previous day too, so a late event for yesterday is picked up. A very late event for a day whose raw events were already pruned is not added to its summary.
- Data Health lists, for every kind of event, the first and last day of detail, the first and last day of summary, the days of each, the days that have detail but no summary, and a status (Complete, Partial, Detail only). Days that have no events are not listed, since a quiet day cannot be told from a gap.
- `Aggregator::summarisedThrough()` gives the last day summarised without a gap. `bi:prune` removes raw events only up to it, so a skipped or failed run in the middle stops pruning at the gap instead of losing history.

## Customer and product reports

- **Customer filters:** segment (one-time, repeat, frequent buyers, counted on confirmed orders to date) and customer district (the district on the default saved address; a customer with none never matches). They narrow every purchase-based customer figure. Browsing, searching and funnel steps are recorded per visit, not per account, so those views say they are not narrowed. They also work on the geography pages and in Regional Performance, which also takes a product filter.
- **Bought together** (Best-Selling Products): products with order lines in the same checkout (payment group), counting each checkout once per pair, confirmed orders only. A supplier's own listing and broker listings of one product are one product, variants are combined, and a pair seen fewer than five times is labelled "Too few to rely on". It does not drive ranking or recommendations.

## Privacy review notes

The existing principles are kept: permission first, no background tracking, no precise location in reports, coordinates of a current capture rounded and cleared after `location_precise_days`, Do Not Track and Global Privacy Control honoured, and `GEOCODER_URL` empty by default. Closing an account now deletes that person's saved locations; each order keeps its own delivery destination, like its address. **Proposals that need a business decision (none are applied):** how long delivery coordinates stay on finished orders (today: with the order, like the address, rather than the 30-day cap on browsing locations); whether the location prompt should wait until after first checkout; and whether to enable a place-name service.

## Insights

Each insight shows the observation, the figures, the period and the comparison period, the limitations of that kind of observation (`InsightEngine::LIMITS`), areas to investigate, and a link to the supporting page. Nothing is changed automatically.

## Queue timing

The export job can run for up to 300 seconds. The database queue releases a job back to the queue after `retry_after` seconds, which would run a slow job twice, so `DB_QUEUE_RETRY_AFTER` must be larger than the longest job timeout. The default is now 360. The server's `.env` may set its own value: **check it is above 300 and restart the queue worker after deploying** (not done by this change).
