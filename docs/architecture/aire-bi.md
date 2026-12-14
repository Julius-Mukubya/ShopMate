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

The scheduler (`php artisan schedule:run` every minute) runs `bi:aggregate` hourly, `bi:insights` daily and `bi:prune` weekly. Exports are built after the response and need no queue worker; see [scheduler-gap.md](scheduler-gap.md).

## Exports

CSV, Excel (.xlsx) and a print view. Any cell starting with `=`, `+`, `-`, `@`, tab or return is written as text with a leading apostrophe. Files are stored privately, are downloadable only by the Super Admin, and expire after the configured number of days.

## Limits

- Delivery charges, stock-out duration and customer geography below district level are not recorded, and the reports say so instead of estimating.
- Behavioural figures start when tracking started. Orders placed earlier have an unknown source.
- Map views are a plain outline grid; no map service is used.
