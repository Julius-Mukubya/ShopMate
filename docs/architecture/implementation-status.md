# Implementation status: batches A to K and the Admin Centre

Status: **built on `frontend/ciscocherop`, 5 December 2026, in draft pull request #5. Not merged into `staging` or `main`, and not deployed.** Where this file and the older planning documents differ, this file describes what exists in the code.

## 1. What is built

| Batch | What exists                                                                                                                                                                                                               | Main services                                                          |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| A     | Account closure with anonymisation (`Settings → Profile → Close account`); every order keeps a snapshot of the sale; the sale record of an order can no longer be changed.                                                | `AccountClosureService`, `OrderSnapshot`                               |
| B     | `admin_actions` gains subject and reason; `order_events` records every order from creation, payment and status change.                                                                                                    | `AdminAction::record`, `OrderObserver`                                 |
| C     | 16 foreign keys from orders, reservations, products, payouts, listings, partnerships, shops and applications to their parents now restrict deletion. (The commit message of `2206721` says 24; the correct number is 16.) | `ForeignKeys`, `shopmate:check-foreign-keys`                           |
| D     | Broker onboarding: `POST /become-broker` with an ID document; Operations approve, ask for changes or reject in Verification.                                                                                              | `BrokerOnboardingService`                                              |
| E     | Shop details and verification; partnership history; categories, subcategories and category details managed by staff and applied over `config/catalog.php`; inventory history.                                             | `CategoryService`, `InventoryService`, `CatalogModerationService`      |
| F     | Saved addresses (`Settings → Addresses`); deliveries recorded when a supplier dispatches or delivers.                                                                                                                     | `AddressService`, `DeliveryService`                                    |
| G     | Append-only earnings ledger written once per paid order; settlements held until released by Finance; refunds requested, approved, then completed with a provider reference; payout items.                                 | `LedgerService`, `SettlementService`, `RefundService`, `PayoutService` |
| H     | Returns, disputes with evidence, support replies and internal notes, conversations between customers and shops (`/messages`).                                                                                             | `DisputeService`, `SupportService`, `MessagingService`                 |
| I     | Verified-purchase reviews, review moderation, content reports (`POST /reports`), banners, featured items, announcements.                                                                                                  | `ReviewService`, `ModerationService`, `ContentService`                 |
| J     | Daily metrics for analytics; buyer-request offers linked to orders.                                                                                                                                                       | `MetricsService`                                                       |
| K     | `shopmate:migrate-legacy-roles` lists accounts whose roles need converting. It changes nothing unless run with the apply option, and never runs automatically.                                                            | `BusinessRoleService`                                                  |

Migrations `2026_12_07_000001` to `2026_12_07_000024` are additive and can run again over a half-finished attempt. They pass on SQLite locally. The MariaDB 11.4 result is the `mariadb` job on GitHub.

## 2. Admin Centre and staff workspaces

Every page of the Super Admin Centre and of the Operations, Support and Finance workspaces is read from the database through one contract. Nothing is sample data. An empty table says so.

| Request                                           | Returns                                                                                                                                               |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /admin/centre`                               | The pages the signed-in staff member may open.                                                                                                        |
| `GET /admin/centre/{section}?q=&filter[x]=&page=` | `title`, `description`, `empty`, `columns`, `filters`, `summary`, `series`, `rows`, `page {current, last, total}`. 20 rows a page.                    |
| `GET /admin/centre/{section}/{record}`            | `title`, `subtitle`, `status`, `facts`, `warnings`, `links`, `tables`, `timeline`, `actions`.                                                         |
| `POST /admin/centre/{section}/{record}/{action}`  | Body `{reason, fields}`. Runs the action through its service. 403 if the action is not offered to this person, 422 with the reason if a rule refuses. |
| `POST /admin/centre/{section}`                    | Creates a record where the page offers it (categories, featured items, banners, announcements, analytics rebuild).                                    |

Sections are classes in `app/Support/AdminCentre/Sections`, registered in `Registry`. Each declares who may view it and which actions each role may take. Superadmins see every page; Operations, Support and Finance see only their own (see `AdminCentreTest`).

## 3. JSON API for signed-in sessions

`/api/v1` is read-only and uses the normal session; there are no tokens yet. Changes go through the page routes, which use the same services.

| Endpoint                                                    | Who                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------- |
| `GET /api/v1/categories`, `/products`                       | Anyone                                                    |
| `GET /api/v1/me`, `/orders`, `/orders/{id}`                 | Signed in; an order only to the people in it and to staff |
| `GET /api/v1/addresses`, `/conversations`, `/notifications` | Signed in, own records                                    |
| `GET /api/v1/earnings`                                      | Suppliers and brokers                                     |

## 4. Pages added for customers, suppliers and brokers

- `/orders/{id}`: the order as sold, its history and delivery, and asking for a return or opening a dispute. Suppliers decide returns on the same page.
- `/settings/addresses`, `/settings/notifications` (in-app notices only; no email or SMS is sent).
- `/messages`: conversations with shops, and with people who share an order.
- "Report this product" on product pages.
- `/become-broker`: the broker application form.

## 5. Policies kept switched off

These are settings with no value until a superadmin enters one in Platform Settings, with a reason that is recorded. Until then the system refuses the action and says why.

| Setting                             | Effect while it has no value                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------- |
| `settlement_release_days`           | No settlement can be released.                                                  |
| `payouts_enabled`                   | Payouts stay paused; Finance can hold them but not mark them paid.              |
| `payout_minimum`, `payout_schedule` | Not used until payouts are enabled.                                             |
| `retention_{category}_months`       | Nothing is deleted automatically. ID documents are never deleted automatically. |

Refunds are never sent automatically: Finance approves one, sends it through the provider, then records the provider reference.

## 6. Decisions still needed

1. The settlement waiting period, the payout minimum and schedule, and when payouts are turned on.
2. Who bears refund costs by default, and the return window.
3. Retention periods for each kind of record, once legal advice is available.
4. Whether to send email or SMS for any notice.
5. Token authentication for a mobile app or partners, if wanted.

## 7. Before deployment

- The `ci` and `mariadb` jobs must pass on the final commit.
- Back up the production database before the migrations run. Batch C changes foreign keys, and MariaDB cannot undo a half-finished schema change, although each migration can be run again.
- After migrating, run `php artisan shopmate:check-foreign-keys` and `php artisan shopmate:migrate-legacy-roles` (report only), and review the Health page in the Admin Centre.

## 8. Built since batches A to K (to 14 December 2026)

| Area                 | What exists                                                                                                                                               | Where it is described                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Broker storefronts   | Brokers list a supplier's product at their own price; shoppers browse broker shops; the supplier still fulfils                                            | [broker-storefronts.md](broker-storefronts.md)              |
| Request a Product    | Customers post requests, traders send sealed offers, 48 hour selection hold, private request-only products, hourly expiry                                 | business rule R11 in [business-rules.md](business-rules.md) |
| Cash on delivery     | Order confirmed when placed, cash recorded after delivery, reminders, settlements held until approved                                                     | [business-rules.md](business-rules.md)                      |
| Cart and payments    | One cart, one payment group, Flutterwave verified on the server, one order per product line                                                               | root README                                                 |
| Aire BI              | Superadmin business intelligence: 16 modules, 48 pages, events, sessions, attribution, daily summaries, insights, exports, long-term history, Data Health | [aire-bi.md](aire-bi.md)                                    |
| Location foundation  | Device location with consent, registration location, confirmed delivery destination on orders, district and city, geographic BI views                     | [aire-bi.md](aire-bi.md)                                    |
| Delivery destination | Checkout captures a confirmed GPS pin or a manual description; the buyer and the seller see it with map, WhatsApp, share and copy actions                 | [aire-bi.md](aire-bi.md)                                    |
| Scheduler additions  | `bi:aggregate`, `bi:insights`, `bi:prune` and the `GenerateExport` queue job                                                                              | [scheduler-gap.md](scheduler-gap.md)                        |

The decisions in section 6 are still open. Three further decisions are open for the location work: how long delivery coordinates on an order are kept, when the location prompt first appears, and whether the external geocoder (`GEOCODER_URL`) is ever turned on. It stays off until approved.
