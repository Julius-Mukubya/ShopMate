# ShopMate

ShopMate is a multi-vendor marketplace connecting customers, verified suppliers (sellers), brokers, and platform operations teams across Uganda, built with **Laravel 13**, **React + TypeScript**, **Inertia.js**, and **Tailwind CSS**, with **Flutterwave** payment integration.

---

## Mandatory Development and Contribution Requirements

> **These requirements are compulsory** for every human developer and every AI coding agent, whatever the size of the change. AI coding agents must also read and follow [AGENTS.md](AGENTS.md) before they start any work. Both documents are part of the repository's rules and are not optional advice.

### Before every commit

Run both commands, in this order, before you commit:

```bash
npx vp check --fix
composer ci:check
```

- `npx vp check --fix` formats and lints the frontend and all Markdown files, and fixes what it can. It changes files, so review what it changed.
- `composer ci:check` runs what GitHub's `ci` job runs: formatting and lint, the TypeScript check, Pint, PHPStan and the PHPUnit tests, on SQLite.
- GitHub also runs the PHPUnit tests and every migration on **MariaDB 11.4** (the `mariadb` job), because production uses it and SQLite is more forgiving. Both jobs must pass before a change counts as complete, and before production deployment. Keep database object names within 64 characters.
- Fix every failure at its cause, then run `composer ci:check` again until it passes. Do not commit or push changes that you know fail.
- This applies to frontend and backend code, Markdown and other documentation, configuration, image assets and attribution files, database migrations and seeders, dependencies and build configuration.
- You need PHP 8.4 and Node.js 22. After a fresh clone, or when routes change, run `composer setup` once so the generated route helpers exist.

**Why this matters.** CI recently failed repeatedly because new `CREDITS.md` files for product, category, banner and shop photographs were not formatted. That blocked production deployment. The formatter checks Markdown tables too, so run `npx vp check --fix` after you create or edit any `.md` file.

### Branches

| Branch    | Purpose                                                                                                                                                                                                                                               |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `staging` | Team integration branch. Contributions from other developers are collected here. All ordinary contributors submit pull requests that target `staging`, and they must pass CI before merging.                                                          |
| `main`    | Lead development and production branch. It holds reviewed, approved, production-ready changes, and it is the only branch that is deployed. Only the lead developer, or maintainers the lead has explicitly authorized, may integrate changes into it. |

How to contribute:

```bash
git switch staging
git pull
git switch -c <short-description>   # your own working branch, from staging
# ...work, then run both commands above...
git push -u origin <short-description>
```

Then open a pull request that targets `staging`.

- When the lead developer changes `main` directly, those changes must be synchronized back into `staging`.
- Do not create additional permanent branches without authorization. Working branches are temporary: delete them after they are merged.
- Before committing or pushing, check which branch you are on and where the work is meant to go. AI coding agents must state both.

### Reference numbers

Every reference that the system generates for a record (such as `ORD-7K9M-4X2P`) must come from `App\Services\ReferenceService` through the `HasReference` trait, never from `Str::random()`, `uniqid()`, a counter or a database id. See [docs/architecture/references.md](docs/architecture/references.md).

### CI and deployment

- CI must pass before a contribution counts as complete. Never merge a pull request with a failed required check.
- Never bypass, disable or weaken a CI check. Never remove a test because it fails. Never suppress an error without resolving its cause.
- Production deployment is **manual** and only from `main`. Never enable automatic deployment (the `AUTO_DEPLOY` repository variable) without explicit authorization.
- Never change deployment scripts, production configuration or server infrastructure without authorization. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Code quality and preservation

- Follow the existing architecture and conventions, and preserve existing functionality unless you are told to change it.
- Keep changes focused. Avoid unrelated modifications, and preserve other developers' work.
- Preserve image credits, attribution and licensing information. Every folder of photographs has a `CREDITS.md`; add an entry in the same table format when you add an image.
- Never commit credentials, secrets, `.env` files or other sensitive information.
- Never use force pushes or destructive Git commands without authorization.
- Review the complete Git diff before committing, and write a clear, descriptive commit message.

### Completion report

When you finish a task, report:

- the features implemented or issues resolved;
- the files created, modified or removed;
- any database or configuration changes;
- the formatting and CI results;
- known limitations and unresolved issues;
- decisions you made without explicit instructions;
- your current branch, and the commit hash if you committed;
- the push and pull request status, where applicable.

Do not report a task as complete if the required checks are failing or were not run. If a check could not be run, say which one and why, and do not claim that the change passed CI.

---

## System Guide

> Written for: developers, maintainers and anyone who has to produce a report on how Aire works. It describes what is built on the integration branch. The detailed design records are in [docs/architecture/](docs/architecture/README.md); this section is the single place to start.

### Contents

1. [What Aire is](#what-aire-is)
2. [Code map](#code-map)
3. [How the marketplace works](#how-the-marketplace-works)
4. [Location and delivery destination](#location-and-delivery-destination)
5. [Aire BI in depth](#aire-bi-in-depth)
6. [Background processes](#background-processes)
7. [Artisan commands](#artisan-commands)
8. [Environment variables](#environment-variables)
9. [Documentation map](#documentation-map)
10. [Generating a system report](#generating-a-system-report)
11. [Known limitations and open decisions](#known-limitations-and-open-decisions)

### What Aire is

Aire (the codebase is named ShopMate) is a multi-vendor marketplace for Uganda. Customers buy from verified suppliers and from brokers who resell a supplier's product at their own price. Staff run the platform from the Admin Centre. Prices are in UGX and the business timezone is Africa/Kampala.

| Role              | What they do                                                                                           | Workspace           |
| ----------------- | ------------------------------------------------------------------------------------------------------ | ------------------- |
| Customer          | Browses, searches, buys, requests products, reviews, opens disputes                                    | `/`, `/orders`      |
| Seller (supplier) | Applies, is verified, lists products, fulfils every order, collects cash on delivery, sees settlements | `/seller/dashboard` |
| Broker            | Lists suppliers' products under their own shop and price; earns a markup or a commission               | `/broker/dashboard` |
| Operations admin  | Moderates products, verifies suppliers, manages orders and delivery                                    | `/admin/operations` |
| Support admin     | Handles tickets, disputes and messages                                                                 | `/admin/support`    |
| Finance admin     | Settlements, refunds, payouts, ledger, cash collection                                                 | `/admin/finance`    |
| Superadmin        | Everything above, platform settings, roles, Aire BI                                                    | `/admin/dashboard`  |

An account is a supplier or a broker, never both, and staff accounts cannot be traders. `App\Support\BusinessAccess` enforces this and `App\Services\BusinessRoleService` applies it.

**Stack:** Laravel 13, Inertia 3, React 19, TypeScript, Tailwind 4, Fortify (email, two-factor, passkeys), Socialite (Google), Flutterwave. SQLite for local work and CI, MariaDB 11.4 in production.

### Code map

| Path                               | Holds                                                                                                     |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `app/Models`, `app/Enums`          | 63 models; 12 enums (order, payment, product, request, offer, broker and supplier statuses, roles)        |
| `app/Services`                     | Business logic: orders, cart, payments, ledger, settlements, refunds, payouts, requests, moderation, etc. |
| `app/Support`                      | Cross-cutting rules: `BusinessAccess`, `MoneyPolicy`, `OrderSnapshot`, `Retention`, `Workspace`           |
| `app/Support/AdminCentre/Sections` | The 38 Admin Centre sections                                                                              |
| `app/Analytics`                    | Aire BI: capture, storage, aggregation, reports, insights, exports                                        |
| `app/Location`                     | Location capture, geocoder, delivery destination                                                          |
| `app/Policies`, `app/Observers`    | Authorisation (orders, conversations, disputes) and model observers (orders, stock, moderation)           |
| `app/Console/Commands`             | 19 artisan commands; the schedule is in `routes/console.php`                                              |
| `resources/js`                     | Inertia pages, components, the Admin Centre modules (`components/admin-centre/modules/bi`)                |
| `tests`                            | PHPUnit feature and unit tests (545 pass, 9 skipped)                                                      |

### How the marketplace works

**Accounts and onboarding.** Public registration always creates a customer. A person can change their name but never their email address, which is their sign-in identity; only a superadmin changes it, from the Users section of the Admin Centre (unique, recorded in the activity log). A supplier applies from Sell on Aire (draft, submitted, then approved, rejected or changes requested) and Operations verifies documents. Broker onboarding uses the same tables. Roles can also be set with `shopmate:assign-role`, which follows the same rules as the screens and writes to the admin activity log.

**Catalogue and moderation.** A product goes live when the seller saves it with a description, a photo and a price (until then it is an `incomplete` draft). Editing a live product keeps it live. Campaigns work the same way and run on their dates. Operations or Superadmin can take a live product or campaign down with a reason at `/admin/operations/moderation` or in the Admin Centre; the shop must have a taken-down product checked again (`pending_review`) before it returns. Only approved products appear in the storefront, categories and search, and only they can be promoted by brokers. Product photos use `PRODUCT_IMAGE_DISK`.

**Brokers and storefronts.** A broker listing is a price and an identity laid over the supplier's product. It has no stock of its own. The supplier sets, per product, whether the broker earns a markup or a commission. The supplier fulfils every order, and cards, product pages and orders say who sold it and who delivers it. See [broker-storefronts.md](docs/architecture/broker-storefronts.md).

**Sharing products and shop QR codes.** A supplier (Products, Share) or broker (Promote, Share this product) shares a product as a picture: the photo, name, price, the shop's name and logo, and a QR code to the product page, sent with the product link. On a phone the picture goes to WhatsApp through the share sheet (choose My status or a chat); WhatsApp has no link that opens Status directly. Other browsers save the image and open WhatsApp with the message. Every supplier shop (My Shop, Shop link) and broker shop (Promote) also has its own QR code with the shop logo in the middle, to download or print. Both are drawn in the browser (
esources/js/lib/share-card.ts, qrcode package), so nothing is stored.

**Cart, checkout and payment.** Checkout is a stand-alone page. A delivery location is a current position read fresh at that moment (one tap, never a reading the browser kept earlier) or written directions; either is enough. Using the current location clears the saved address from the form and asks only for a nearby landmark, and a phone number is always needed. An address is saved to the account only if the customer ticks save (and gives a landmark). Nothing from an earlier order is reused. **Promo codes** are entered at checkout and checked by the server (`CouponService`): Aire carries the discount out of its own commission, so supplier and broker earnings stay on the full price, a line's discount can never exceed Aire's commission on it, each customer can use a code once, and the discount is written on each order (`orders.discount_amount`). The customer, the cash collected on delivery and refunds all use the amount actually payable. One cart is paid with one payment group. Each product line becomes its own order. Card and mobile money payment go through Flutterwave and are confirmed on the server (webhook and verification), never from the browser. The order stores a snapshot of price, names and parties so later edits never change history (`OrderSnapshot`).

**Cash on delivery.** The order is confirmed when placed. Cash is recorded only after delivery; the shop is reminded daily (`shopmate:remind-cash-collection`), and COD settlements stay held until approved (`COD_SETTLEMENTS_APPROVED`).

**Commission.** Every sale pays the standard platform charge unless a rule in the Admin Centre (Commission Rules, superadmin only) waives, sets, raises or lowers it. A rule can be limited by supplier, registered district (from the approved application), category, product, broker or payment method, with start and end dates; the narrowest match wins (`CommissionEngine`). Rules are never edited, only ended, and each order keeps what it was charged. Cash-order commission is owed by the supplier once collection is switched on (`commission_collection_since`); finance records payments or sets them off against released earnings (`CommissionCollectionService`), `shopmate:remind-commission` reminds overdue shops daily, and blocking their cash orders is off unless a number of days is set.

**Money.** The ledger is append-only. Settlements are held, then released automatically (`shopmate:release-settlements`, hourly) once the order is delivered, nothing is open on it (dispute, return, refund) and `settlement_release_days` (default 3, set by a superadmin) have passed; cash on delivery waits for `COD_SETTLEMENTS_APPROVED`. Finance can still release one earlier or hold one back. Releasing makes earnings available; paying a payout out stays a recorded Finance step. Refunds are approved by Finance, sent through the provider by hand, then the provider reference is recorded. Payouts stay paused until `payouts_enabled` is set. These settings have no value until a superadmin enters one with a reason (see [implementation-status.md](docs/architecture/implementation-status.md)). `shopmate:reconcile-ledger` checks the ledger.

**Orders and delivery.** Orders move through `OrderStatus` with every change kept in an order history. The seller sees the delivery destination (below). `OrderPolicy` limits who can see an order.

**Disputes, support, messaging, reviews.** Buyers and sellers can open disputes (`DisputePolicy`), message each other (`ConversationPolicy`), raise support tickets and review products and shops. Notifications are in-app, with optional browser push (see below); no email or SMS is sent.

**Notifications, push and announcements.** Every notice is stored first (`AppNotice`, in-app) and read from the bell or `/notifications/history`. Orders, payments, disputes, applications and support notices are essential: their in-app copy cannot be switched off. Browser push is an extra channel (`minishlink/web-push`, VAPID keys from `shopmate:push-keys`, set as `VAPID_*`). It is queued, sends only a short title and a generic body for private topics, drops expired subscriptions and never blocks the in-app notice. Push needs HTTPS and a service worker; on iPhone and iPad it works only for a web app added to the Home Screen (iOS 16.4+). Changing the VAPID keys disconnects every device. Staff can still broadcast a notice to one role, several or everyone, optionally scheduled (`shopmate:release-announcements` runs every minute); it reaches people only as a notification, with no separate announcements page or card.

**Support tickets and reported issues.** Anyone signed in can raise a concern from the Help Centre (it opens a ticket and shows its reference); tickets (`/support`) have a category, attachments (private, 3 files of 5 MB: jpg, png, webp, pdf), a lifecycle of open, in progress, awaiting customer, resolved and closed, an answer-due time, an owner and staff-only internal notes. Support and Superadmin work them in the Admin Centre. Reported issues (`/reports`) are separate: they cover broken pages, wrong information, technical errors, suspicious activity and misuse, plus reports about reviews, products and shops, and are handled by Support, Operations and Superadmin with notes, assignment and a recorded resolution. Reference prefixes are `TKT` and `ISS`.

**Reviews.** Only a buyer with a delivered order of a product (paid online, or cash on delivery) can review it; one review per product, editable by its author unless moderators hid it. Product, broker and shop ratings are separate. Hiding or restoring is audited and the author is told.

**Request a Product.** A customer posts a request. Matching traders are notified through the queue (`NotifyMatchingTraders`, `NotifyTraderBatch`) and send sealed offers. The customer selects one; the choice holds for 48 hours. Request-only products and their photos are private (`PRODUCT_PRIVATE_IMAGE_DISK`). Expired requests and lapsed holds are released hourly (`shopmate:expire-requests`).

**Homepage, search and wishlist.** The homepage shows banners, campaigns and featured items managed in the Admin Centre. "Recently viewed" is kept per account for signed-in people (and on the device only for visitors), and shows only when something was viewed. Search and the wishlist are customer features; searches that return nothing feed Aire BI as unmet demand.

**Admin Centre.** `/admin/*` hosts the 38 sections, reached as `?section=<name>&record=<id>`. Staff workspaces (`operations`, `support`, `finance`) show the sections their role may use; Superadmin sees all and alone sees Platform Settings, roles and Aire BI.

**JSON API.** `/api/v1` is a read-only API for signed-in sessions (no tokens). See [api-reference.md](docs/architecture/api-reference.md).

**Data protection.** Orders and financial records are never deleted. Closing an account anonymises it and deletes personal location data (`AccountClosureService`); accounts with trade history are never removed. `RecordRetention` protects the financial and trade models from deletion and `shopmate:retention-report` lists what is held. See [data-protection.md](docs/architecture/data-protection.md).

**Sign-in security.** Sign-in, the forms Fortify leaves open (create account, reset link, new password, confirm password) and Google sign-in are rate limited; the login limit also counts per account, so a forged `X-Forwarded-For` cannot get round it (set `TRUSTED_PROXIES` to your web server). Changing or resetting a password signs out every other device. Google sign-in needs a verified Google email, links an existing account only after its owner types the account password, honours two-factor and "keep me signed in", and an account made through Google can confirm sensitive actions with Google instead of a password it never set. Sign-ins, failures, Google links, password changes and two-factor use are recorded in `auth_events` (no emails, passwords, codes or tokens; kept a year, pruned by `model:prune`) and shown to a superadmin on each account in Users.

**Reference numbers.** Every generated reference (such as `ORD-7K9M-4X2P`) comes from `ReferenceService` through the `HasReference` trait. See [references.md](docs/architecture/references.md).

### Location and delivery destination

Aire keeps four separate locations and never merges them:

| Location              | Source                                      | Used for                                          |
| --------------------- | ------------------------------------------- | ------------------------------------------------- |
| Customer current      | Device GPS, only after the customer agrees  | Where customers are now (Customer Locations)      |
| Customer registration | Entered at registration or in addresses     | Where customers say they live                     |
| Delivery destination  | Confirmed at checkout, stored on the order  | Where goods went (Regional Performance, delivery) |
| Business location     | The supplier or broker's registered address | Where traders are based (Business Distribution)   |

- **Prompt and consent.** Customers and guests (not staff or traders) are asked once, from a location prompt. Preferences are in Settings, Addresses. `GET/POST/DELETE /location/device` reads, stores or removes the device location. Do Not Track and Global Privacy Control are respected unless that setting is turned off.
- **Privacy.** Analytics keep only district and city, rounded coordinates, and exact coordinates for `location_precise_days` (default 30) before they are removed. Closing an account deletes `customer_locations`.
- **Geocoder.** Off by default (`NullGeocoder`). Setting `GEOCODER_URL` enables `NominatimGeocoder`, which sends coordinates to that service. Do not enable it without approval.
- **Checkout destination.** The customer either confirms a GPS pin (the order stores latitude, longitude, accuracy, source `gps` and `delivery_confirmed_at`) or describes the place in a note (source `manual`). A pin that is not confirmed is not stored. Columns: `delivery_latitude`, `delivery_longitude`, `delivery_accuracy_m`, `delivery_location_source`, `delivery_district`, `delivery_note`, `delivery_confirmed_at`.
- **Sharing.** Only the buyer and the order's seller (and staff in the Admin Centre) see the destination, on the order page and the seller dashboard, with Open in Maps (`https://www.google.com/maps?q=LAT,LNG`), WhatsApp, Share and Copy. Any other trader gets a 403. Aire does not set a delivery charge from the destination.

### Aire BI in depth

Aire BI is the business intelligence area of the Super Admin Centre. It is **read-only over business records**: it reads orders, payments, products and requests and writes only its own `analytics_*` tables. It is reached at `/admin/bi/*`, superadmin only, and the Admin Centre sidebar is its single navigation (`?section=bi&record=<page>`).

#### Data flow

1. **Capture.** The browser sends events (page and product views, searches, add to cart, checkout steps, banner and campaign clicks). The server records others itself (orders, payments, requests, and visits through the `TrackVisit` middleware). `Catalogue` lists every allowed event and metric; anything else is rejected.
2. **Identity.** Two first-party cookies, `aire_vid` (visitor) and `aire_sid` (session). A session closes after `session_minutes` of inactivity. BI reports counts, not individuals.
3. **Attribution.** Each session records its source (direct, search, social, referral, campaign, a trader's `ref` link) with first and last touch. An order is credited to a visit inside `attribution_days`; direct visits never take credit from a real source.
4. **Storage.** `analytics_events` (raw), `analytics_sessions`, `analytics_daily` (summaries), `analytics_attributions`, `analytics_insights`, `analytics_marketing_spend`, `analytics_runs` (task log), `analytics_exports`.
5. **Aggregation.** `bi:aggregate` (hourly) rebuilds today and yesterday into `analytics_daily` by dimension (source, term, product, seller, broker, banner, campaign, hour, weekday, district). Rebuilding a day replaces it, so it can run again safely; yesterday is rerun to catch late events.
6. **Retention.** Raw events are kept `raw_event_days` (180), sessions `session_days` (365), dismissed insights `insight_days` (365), exports `export_days` (7), coordinates `location_precise_days` (30). `bi:prune` removes data only for days already summarised.
7. **History.** After raw events are pruned, behavioural reports read the daily summaries (`History`, `Behaviour::byDimension`). Where a view cannot be rebuilt from summaries, a whole-period block is appended with event counts only, and `coverage.detailed_from` says where detail starts. Reports on orders and money read business records and do not depend on pruning.
8. **Data Health.** Shows coverage by metric, a daily-summary coverage table, the last run of each task and warnings, so you can tell whether a figure rests on full data, summaries only or partial data.

#### Periods, filters and definitions

- **Periods.** Today, yesterday, 7, 30 and 90 days, this and last month, custom, and "All available data" (from the earliest order, raw event or daily summary). All in Africa/Kampala. Comparison is against the previous period of equal length.
- **Filters** (allow-listed in `Filters::KEYS`): category, seller, broker, product, source, payment method, order status, region, customer segment (`one_time`, `repeat`, `frequent`) and customer district. Filters are applied in the database. Customer filters narrow customer reports and order-based figures; they do not narrow browsing counts.
- **Confirmed and delivered.** Sales figures use confirmed orders (paid, or cash on delivery placed); "delivered" figures use delivered orders. GMV is confirmed merchandise value, platform revenue is recognised revenue from the ledger, and cash collected is cash on delivery recorded. Each tile has an information icon with its definition.
- **Rates.** Conversion, cart and checkout abandonment, cancellation, return, repeat, retention, click-through, search success and request fulfilment are defined in `Catalogue`. CAC and ROAS appear **only when real marketing spend** has been entered; nothing is estimated.
- **Minimum samples.** Small samples show "not enough data" rather than a trend (`insight_min_sample`, `min_history_days`).

#### The 16 modules and 48 pages

Module ids: `executive`, `geography`, `sales`, `products`, `categories`, `customers`, `businesses`, `time`, `marketing`, `demand`, `financial`, `usage`, `operations`, `insights`, `reports`, `health`. Pages are defined in `resources/js/components/admin-centre/modules/bi/pages.ts`; each page's data comes from a `Report` class in `app/Analytics/Reports`.

| Group                   | Pages and what they answer                                                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Executive Overview      | Marketplace Overview (headline sales, orders, customers, traffic); Growth and Performance (change against the previous period)                                                                       |
| Geographic Intelligence | Regional Performance (sales by delivery district, with a product filter); Customer Locations (people, current and compare views); Business Distribution (where traders are); Regional Product Demand |
| Sales Intelligence      | Sales Performance; Sales Trends; Order Analysis; Sales Comparisons                                                                                                                                   |
| Product and Category    | Best-Selling Products (with Bought Together); Product Performance; Category Performance; Product Demand; Inventory and Availability                                                                  |
| Customer Intelligence   | Customer Growth; Purchasing Behaviour; Customer Preferences; Customer Retention; Customer Conversion                                                                                                 |
| Business Intelligence   | Supplier Performance; Broker Performance; Shop Performance; Business Growth                                                                                                                          |
| Time and Seasonal       | Peak Hours; Peak Days; Monthly Trends; Seasonal Performance (commercial periods set in Analytics Settings)                                                                                           |
| Marketing Intelligence  | Traffic Sources; Customer Acquisition; Campaign Performance; Homepage Performance                                                                                                                    |
| Market Demand           | Search Intelligence; Unmet Demand (searches without results, requests without offers); Product Requests; Market Opportunities                                                                        |
| Financial Intelligence  | Financial Overview; Revenue Performance; Payment Analysis; Earnings and Settlements                                                                                                                  |
| Platform and Operations | Platform Usage; Feature Performance; Delivery Performance; Returns and Cancellations                                                                                                                 |
| Insights and Reports    | Strategic Insights; Reports and Exports; Analytics Settings; Data Health                                                                                                                             |

- **Bought Together.** Pairs of products ordered in the same payment group; a pair needs at least 5 occurrences to count as "Enough to note".
- **Customer segments.** One-time (one purchase occasion), repeat (two or more), frequent (at least `frequent_buyer_orders`, default 3). Inactive means no purchase for `inactive_days` (90); high spenders are the top `high_spender_percent` (10%).
- **Geographic views.** Delivery destination comes from the order; customer location from `customer_locations`; business location from the trader's address. Customer Locations offers people, current and compare (the four locations side by side).

#### Insights

`bi:insights` (daily 06:00) runs `InsightEngine`, which applies nine fixed rules and stores a result only when the sample is large enough. An insight is a statement with the figures behind it, never a prediction. A fingerprint prevents duplicates.

| Rule                      | Fires when                                                                |
| ------------------------- | ------------------------------------------------------------------------- |
| Sales change              | Confirmed value moved by at least the growth threshold with enough orders |
| Category change           | A category's orders rose or fell by at least the growth threshold         |
| Viewed but not bought     | A product has at least `browse_min_views` views and no orders             |
| Searches without results  | A no-result search was repeated at least `unmet_demand_min` times         |
| Requests without offers   | A category got at least `unmet_demand_min` requests with no offer         |
| Frequent cancellations    | A supplier with 3 or more orders has 30% or more cancelled                |
| Out of stock but wanted   | A product at zero stock still has enough views                            |
| Traffic that does not buy | A source has enough sessions and no credited orders                       |
| Demand without suppliers  | A district has several delivered orders and no approved supplier there    |

#### Reports, settings and spend

- **Exports** are CSV or XLSX, generated by the queued `GenerateExport` job (timeout 300 seconds), kept for `export_days` and downloaded from Reports and Exports. Each is recorded in `analytics_exports`.
- **Analytics Settings** (`Settings::FIELDS`) cover: collecting events, respecting privacy signals, session length, attribution and conversion windows, every retention period, segment thresholds, insight thresholds and seasons. Changes are written to the audit log.
- **Marketing spend** is entered by hand per source and period, and can be removed. Nothing is invented.

### Background processes

Both must run in production; the exact commands are in [scheduler-gap.md](docs/architecture/scheduler-gap.md).

| Command                           | When         | Purpose                                                    |
| --------------------------------- | ------------ | ---------------------------------------------------------- |
| `shopmate:remind-cash-collection` | Daily 09:00  | Reminds shops about cash to hand in                        |
| `shopmate:expire-requests`        | Hourly       | Expires requests and releases lapsed offer holds           |
| `shopmate:release-settlements`    | Hourly       | Releases earnings of delivered orders after the wait       |
| `shopmate:release-announcements`  | Every minute | Publishes scheduled announcements that are due             |
| `shopmate:prune-product-images`   | Weekly       | Removes unused product photo files                         |
| `shopmate:prune-request-images`   | Weekly       | Removes unused request and offer photo files               |
| `bi:aggregate`                    | Hourly       | Rebuilds Aire BI daily summaries                           |
| `bi:insights`                     | Daily 06:00  | Generates Aire BI insights                                 |
| `bi:prune`                        | Weekly       | Removes Aire BI data past retention (summarised days only) |

Run `php artisan schedule:run` every minute, and a queue worker (`QUEUE_CONNECTION=database`) with `php artisan queue:restart` after each deployment. Queued jobs: `NotifyMatchingTraders`, `NotifyTraderBatch`, `GenerateExport`. Keep `DB_QUEUE_RETRY_AFTER` above 300 (the default is 360).

### Artisan commands

| Command                                                 | Purpose                                                    |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `shopmate:assign-role {email} {role}`                   | Assign a role under the business-access rules              |
| `shopmate:audit-roles`                                  | List accounts whose roles conflict                         |
| `shopmate:create-admin`                                 | Create or recover a superadmin from environment variables  |
| `shopmate:secure-default-accounts`                      | Replace default demo passwords                             |
| `shopmate:migrate-legacy-roles`                         | Report accounts on old roles (report only)                 |
| `shopmate:check-foreign-keys`                           | Check foreign-key integrity after migrating                |
| `shopmate:backfill`, `shopmate:backfill-references`     | Fill derived data and missing reference numbers            |
| `shopmate:rebuild-metrics`                              | Rebuild stored shop and product metrics                    |
| `shopmate:reconcile-ledger`                             | Check that the ledger agrees with payments and settlements |
| `shopmate:retention-report`                             | List records held under the retention rules                |
| `shopmate:remind-cash-collection`                       | Cash-on-delivery reminders (scheduled)                     |
| `shopmate:release-announcements`                        | Publish due scheduled announcements (every minute)         |
| `shopmate:remind-commission`                            | Remind shops of overdue commission (scheduled)             |
| `shopmate:release-settlements`                          | Release due earnings automatically (scheduled hourly)      |
| `shopmate:publish-waiting-products`                     | Put live products and campaigns that waited for review     |
| `shopmate:push-keys`                                    | Print a new VAPID key pair for browser push                |
| `shopmate:expire-requests`                              | Expire requests and offer holds (scheduled)                |
| `shopmate:prune-product-images`, `prune-request-images` | Remove unreferenced photo files (scheduled)                |
| `bi:aggregate`, `bi:insights`, `bi:prune`               | Aire BI summaries, insights and retention (scheduled)      |
| `bi:backfill`                                           | Summarise history from before Aire BI; run by hand once    |

Never run backfills, pruning or seeders against production without approval.

### Environment variables

| Variable                                                               | Purpose                                                                                                                                                                                     |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_*`, `DB_*`, `SESSION_*`, `MAIL_*`, `AWS_*`, `FILESYSTEM_DISK`     | Standard Laravel settings                                                                                                                                                                   |
| `QUEUE_CONNECTION`, `DB_QUEUE_RETRY_AFTER`                             | Queue driver (`database`) and retry window (360)                                                                                                                                            |
| `SHOPMATE_ADMIN_EMAIL`, `SHOPMATE_ADMIN_PASSWORD`                      | One-time superadmin creation or recovery (12+ characters); remove after                                                                                                                     |
| `PRODUCT_IMAGE_DISK`, `PRODUCT_PRIVATE_IMAGE_DISK`                     | Public and private photo disks                                                                                                                                                              |
| `FLW_PUBLIC_KEY`, `FLW_SECRET_KEY`, `FLW_WEBHOOK_SECRET_HASH`          | Flutterwave credentials                                                                                                                                                                     |
| `FLW_BASE_URL`, `FLUTTERWAVE_ENABLED`, `FLW_CURRENCY`                  | Flutterwave endpoint, on/off switch and currency                                                                                                                                            |
| `COD_SETTLEMENTS_APPROVED`                                             | Allows cash-on-delivery settlements to be released                                                                                                                                          |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`               | Browser push keys (empty = push off); never commit the private key                                                                                                                          |
| `TRUSTED_PROXIES`, `SESSION_SECURE_COOKIE`, `REQUIRE_STAFF_TWO_FACTOR` | Web server address(es) allowed to set the visitor address (`*` trusts all); secure session cookie (on by default in production); staff must set up two-factor or a passkey (off by default) |
| `GEOCODER_URL`, `GEOCODER_AGENT`                                       | Optional external geocoder; empty (off) by default                                                                                                                                          |
| `VITE_*`                                                               | Frontend build; `VITE_HOME_PREVIEW` must be `false` in production                                                                                                                           |

### Documentation map

| Question                                         | Read                                                                                                                                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| How is Aire BI built and what does it hold?      | [aire-bi.md](docs/architecture/aire-bi.md)                                                                                                                                           |
| What are the business rules?                     | [business-rules.md](docs/architecture/business-rules.md)                                                                                                                             |
| Who may do what?                                 | [permissions-matrix.md](docs/architecture/permissions-matrix.md)                                                                                                                     |
| What tables exist?                               | [database-schema.md](docs/architecture/database-schema.md), [erd.md](docs/architecture/erd.md)                                                                                       |
| What is built and what is open?                  | [implementation-status.md](docs/architecture/implementation-status.md), [decisions.md](docs/architecture/decisions.md)                                                               |
| Routes and API                                   | [api-reference.md](docs/architecture/api-reference.md), [openapi.yaml](docs/architecture/openapi.yaml)                                                                               |
| Brokers, suppliers, homepage                     | [broker-storefronts.md](docs/architecture/broker-storefronts.md), [supplier-centre.md](docs/architecture/supplier-centre.md), [homepage-hero.md](docs/architecture/homepage-hero.md) |
| Search visibility (SEO), sitemap, share previews | [seo.md](docs/architecture/seo.md)                                                                                                                                                   |
| Background processes                             | [scheduler-gap.md](docs/architecture/scheduler-gap.md)                                                                                                                               |
| Deployment                                       | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)                                                                                                                                             |

`database-schema.md` and `erd.md` are design records written before Aire BI and the location work. For those tables (`analytics_*`, `customer_locations`, the `orders.delivery_*` columns, `analytics_sessions.district` and `city`) read [aire-bi.md](docs/architecture/aire-bi.md) and the migrations.

### Generating a system report

1. Start with this section for roles, flows and the code map.
2. For the rules each flow obeys, use `business-rules.md` and `permissions-matrix.md`.
3. For counts (migrations, models, routes, tests), run `php artisan route:list --except-vendor`, count `database/migrations`, and run `php artisan test`.
4. For BI behaviour, use `aire-bi.md`; for the page list, `pages.ts`; for metric definitions, `app/Analytics/Catalogue.php`; for thresholds, `Settings::FIELDS`.
5. For the health of a running system, open Data Health and the Admin Centre Health page, and run `shopmate:retention-report`, `shopmate:audit-roles` and `shopmate:reconcile-ledger`.
6. For open decisions, read `decisions.md` and the list below.

### Known limitations and open decisions

- Settlement, payout, refund-window and retention settings have no value until a superadmin enters them; the system refuses the action meanwhile.
- No email or SMS notices exist; notifications are in-app plus optional browser push. Push on iOS needs the Home Screen app. Background push was verified end to end on desktop Edge (Windows push service) and desktop Chrome (Google's push service) with the page closed: subscribe, deliver, show, expire in the browser, turn off. Tapping a notice is checked only against a fake service worker scope (`tests/js/service-worker.mjs`), because a browser cannot be made to open a window without a real tap. Android Chrome, Firefox, Safari and iPhone were not tested. A device the browser dropped silently stays listed until the push service reports it gone, and can be removed by hand in Settings.
- The delivery pin is a GPS fix the customer confirms; there is no draggable map.
- History blocks after pruning ignore filters and give event counts only.
- Customer segment and district filters do not narrow browsing views.
- The external geocoder is off; district comes from what the customer or device supplies.
- Open decisions: how long delivery coordinates on orders are kept, when the location prompt first appears, whether to enable the geocoder, and the points in `decisions.md`.
- The Google Maps and WhatsApp links were checked for correct form but not opened externally from the test environment.

---

## Prerequisites

- **PHP `>= 8.4.1`** (with `pdo_sqlite` / `pdo_pgsql`, `mbstring`, `openssl`, `curl`, `zip` extensions)
- **Composer**
- **Node.js 22** (the version CI and production use) & **npm**

> **Windows (Herd Lite) note:** If an older PHP (e.g. XAMPP PHP 8.2) is first in your `PATH`, prepend Herd Lite's PHP 8.4+ binary before running Composer, Artisan, or `npm run build`:
>
> ```powershell
> $env:PATH = "$env:USERPROFILE\.config\herd-lite\bin;$env:PATH"
> php --version
> ```

---

## Local Setup

1. **Clone the repository**

    ```bash
    git clone https://github.com/Julius-Mukubya/ShopMate.git
    cd ShopMate
    ```

2. **Install dependencies**

    ```bash
    composer install
    npm install
    ```

3. **Configure environment**

    ```bash
    cp .env.example .env
    php artisan key:generate
    ```

    By default, `.env.example` uses SQLite (`DB_CONNECTION=sqlite`). Create `database/database.sqlite` if it does not already exist, or configure PostgreSQL / MySQL in `.env`.

4. **Run migrations and seed demo data**

    ```bash
    php artisan migrate --seed
    ```

    This runs `DatabaseSeeder`, which seeds all role accounts (`RoleUsersSeeder`) and featured marketplace products (`FeaturedProductSeeder`).

5. **Start the development servers**

    In terminal 1 (Vite frontend):

    ```bash
    npm run dev
    ```

    In terminal 2 (Laravel backend):

    ```bash
    php artisan serve
    ```

    Open `http://127.0.0.1:8000` in your browser.

---

## Default Seeded Credentials

After running `php artisan migrate --seed` (or `php artisan db:seed --class=RoleUsersSeeder`), the following verified accounts are available for testing.

**Default password for all seeded accounts:** `password`

| Role                           | Email                    | Default Workspace / Route |
| ------------------------------ | ------------------------ | ------------------------- |
| **Customer**                   | `customer@shopmate.ug`   | `/` (orders at `/orders`) |
| **Seller (Verified Supplier)** | `supplier@shopmate.ug`   | `/seller/dashboard`       |
| **Broker**                     | `broker@shopmate.ug`     | `/broker/dashboard`       |
| **Operations Admin**           | `operations@shopmate.ug` | `/admin/operations`       |
| **Support Admin**              | `support@shopmate.ug`    | `/admin/support`          |
| **Finance Admin**              | `finance@shopmate.ug`    | `/admin/finance`          |
| **Superadmin**                 | `superadmin@shopmate.ug` | `/admin/dashboard`        |

**Production:** these accounts are never seeded when `APP_ENV=production`, and the container start script replaces any leftover default passwords. To create or recover a superadmin, set `SHOPMATE_ADMIN_EMAIL` and `SHOPMATE_ADMIN_PASSWORD` (12 or more characters), redeploy, sign in, then remove both.

**Demo marketplace (development only):** `php artisan db:seed` also creates demonstration shops, products with generated photos, brokers, requests, reviews and sample orders. It is safe to run again. Extra accounts use `demo.<name>@shopmate.ug` (for example `demo.fashion`, `demo.electronics`) with the password `password`.

**Product photos:** run `php artisan storage:link` once. PHP needs the `gd` and `exif` extensions, and `upload_max_filesize` of at least 8M. Choose the disk with `PRODUCT_IMAGE_DISK`. `php artisan shopmate:prune-product-images` removes unused files.

**Request a Product:** photos of offers and of request-only products are private. They are stored on `PRODUCT_PRIVATE_IMAGE_DISK` (default `local`, `storage/app/private`) and served only to the people on the request and to staff. Production needs the scheduler and a queue worker running; see [docs/architecture/scheduler-gap.md](docs/architecture/scheduler-gap.md) for the exact commands.

> **Note:** Public registration (`/register`) always creates a `customer` account. Role assignment is intentionally restricted to CLI or admin management.

**Aire BI:** the Super Admin Centre includes Aire BI, a business intelligence area. See the [System Guide](#aire-bi-in-depth) and [docs/architecture/aire-bi.md](docs/architecture/aire-bi.md) for how it works and the commands it adds (`bi:aggregate`, `bi:insights`, `bi:backfill`, `bi:prune`).

---

## Role Assignment & Product Workflow

- **Assign a role via CLI:**

    ```bash
    php artisan shopmate:assign-role user@example.com seller
    php artisan shopmate:assign-role user@example.com broker
    php artisan shopmate:assign-role user@example.com operations
    php artisan shopmate:assign-role user@example.com superadmin
    ```

    Supported roles: `customer`, `seller`, `broker`, `operations`, `support`, `finance`, `superadmin`.

    The command follows the same rules as the admin screens (`App\Support\BusinessAccess`, applied by `App\Services\BusinessRoleService`):
    - `seller` only gives selling back to an account whose supplier application was approved. New suppliers apply from **Sell on Aire** and are approved under Verification.
    - `broker` is the only way to make a broker until broker onboarding exists. It refuses suppliers, supplier applicants and accounts with conflicting roles.
    - Staff roles are refused for suppliers and brokers, and for accounts that own products or broker listings.
    - Every change is written to the admin activity log. Run `php artisan shopmate:audit-roles` to list accounts whose roles conflict; nothing is converted automatically.

- **Product submission & moderation:**
    - Sellers submit products at `/seller/products` or `/seller/dashboard` (new submissions start in `pending_review`).
    - Operations admins and Superadmins approve or reject submissions at `/admin/operations/moderation`.
    - Approved products appear in the public storefront (`/`, `/products`, `/category/{slug}`) and are available for brokers to promote.

---

## Production Deployment (Docker / Render + Neon PostgreSQL)

The repository includes a `Dockerfile` and `docker/start.sh` configured for Render web services with persistent PostgreSQL (e.g., Neon):

- Leave the Render **Root Directory** blank, since the app is at the repository root.
- Configure the following environment variables:
    - `APP_KEY` (generated via `php artisan key:generate --show`)
    - `APP_URL` (your live `https://...onrender.com` URL)
    - `APP_ENV=production`
    - `APP_DEBUG=false`
    - `DB_CONNECTION=pgsql`
    - `DB_URL` (PostgreSQL connection string with `?sslmode=require`)
    - `FLW_PUBLIC_KEY`, `FLW_SECRET_KEY`, `FLW_WEBHOOK_SECRET_HASH` (for Flutterwave payments)
- On container boot, `docker/start.sh` runs `php artisan migrate --force` automatically, caches config/routes/views, and starts Apache.

---

## Production Deployment (VPS)

Deployment to <https://shop.resnetsystems.com> is started by hand from the `deploy` workflow, and can be made automatic once verified. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the steps, secrets and recovery.

---

## Running Tests & Type Checks

Before every commit, run the two commands in [Mandatory Development and Contribution Requirements](#mandatory-development-and-contribution-requirements):

```bash
npx vp check --fix
composer ci:check
```

To run one part of `composer ci:check` while you work:

```bash
npm run check          # formatting and lint
npm run types:check    # TypeScript
composer lint:check    # Pint
composer types:check   # PHPStan
php artisan test       # PHPUnit
```

### Running the tests on MariaDB

CI runs the migrations and tests on MariaDB 11.4. To do the same locally, start a MariaDB 11.4 server, create an empty database, and point the tests at it with environment variables (they override `phpunit.xml`). PHP needs the `pdo_mysql` extension.

```bash
DB_CONNECTION=mariadb DB_HOST=127.0.0.1 DB_PORT=3306 DB_DATABASE=shopmate_ci \
DB_USERNAME=root DB_PASSWORD=<password> php artisan test
```

Use a throwaway database: the tests empty it. Never point them at a database that holds data you want to keep.

---

## Test Catalogue Seeding & ABO Attribution (CC BY 4.0)

In local and staging environments only (never production), you can populate realistic test products with multi-angle photographs from the **Amazon Berkeley Objects (ABO)** dataset using the idempotent Artisan command:

```bash
# Dry run (inspect category distribution without writing products or downloading images)
php artisan shopmate:seed-abo-products --count=1000 --dry-run

# Seed 20 products first, or run in batches up to 1,000 products
php artisan shopmate:seed-abo-products --count=20
php artisan shopmate:seed-abo-products --count=1000 --batch=200

# Remove every ABO-seeded product, its stored images, and ABO test shops in one command
php artisan shopmate:seed-abo-products --purge
```

Metadata shards (`listings_{0..f}.json.gz`) and `images.csv.gz` are cached in `storage/app/private/abo/`, and only images for selected products are downloaded and stored on the configured product image disk (`PRODUCT_IMAGE_DISK`).

### Attribution

Product titles, descriptions, attributes and catalog images seeded by `shopmate:seed-abo-products` are derived from the [Amazon Berkeley Objects (ABO) Dataset](https://amazon-berkeley-objects.s3.amazonaws.com/index.html) by **Amazon.com**, licensed under the [Creative Commons Attribution 4.0 International License (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

Dataset authors: Matthieu Guillaumin (Amazon.com), Thomas Dideriksen (Amazon.com), Kenan Deng (Amazon.com), Himanshu Arora (Amazon.com), Jasmine Collins (UC Berkeley), and Jitendra Malik (UC Berkeley).

Modifications made for this test marketplace: images are resized and re-encoded as WebP/JPEG thumbnails on local storage; UGX prices, SKUs (`ABO-*`), inventory levels, and test discounts are synthetically generated.
