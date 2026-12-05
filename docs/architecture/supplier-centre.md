# Supplier Centre

How the Supplier Centre (`/seller/dashboard`) reads and writes the shared backend, and how it stays consistent with the Super Admin Centre. Updated 5 December 2026 on branch `supplier-centre-integration`.

## 1. Principles

- One backend. The Supplier Centre has no tables, services or business rules of its own. It reads and writes the same records the Admin Centre shows.
- Live data only. Sample data, demonstration switches and "coming soon" views are gone. A module with nothing to show says so.
- Everything is scoped to the signed-in shop (`seller_id = auth user`). Another shop's record returns 403 or is absent.
- No new business policy. Payout, release and refund policies stay switched off ([implementation-status.md](implementation-status.md) section 5).

## 2. How a page gets its data

| Module                                | Source                                                                                                                |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Overview, products, shop, brokers     | Inertia props from `Seller\ProductController::dashboard()`                                                            |
| Orders                                | `GET /seller/centre/orders?filter=&page=`, 20 per page, with a count for each filter                                  |
| Inventory and stock adjustments       | `GET /seller/centre/inventory`, `POST /seller/centre/inventory/{product}/adjust`                                      |
| Finances                              | `GET /seller/centre/finances` (ledger balance, entries, settlements, payouts, unrecorded orders)                      |
| Analytics                             | `GET /seller/centre/analytics?days=7\|30\|90`, worked out from the shop's own orders                                  |
| Requests, notifications, messages     | `GET /seller/centre/requests`, `/notifications`, `/conversations`                                                     |
| Reviews                               | `GET /seller/centre/reviews`, published reviews only                                                                  |
| Order status, returns, broker choices | Existing routes: `PATCH /seller/orders/{order}`, `/seller/returns/{return}/decide`, `/seller/brokers/{application}/…` |
| Shop details                          | `PATCH /seller/store-settings` (phone, email, district, town, delivery and returns wording)                           |

The browser helper is `resources/js/components/supplier/centre-api.ts`. The JSON endpoints are in `Seller\CentreController`, inside the existing `seller` route group, so the same role and suspension middleware applies.

## 3. Where supplier and admin meet

| Supplier does or sees                   | Admin Centre shows or controls                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------- |
| Submits a product (`pending_review`)    | Moderation queue; the decision reaches the supplier as an in-app notice             |
| Adjusts stock with a reason             | Inventory movement list: change, balance, who, and why (`inventory_movements.note`) |
| Paid order arrives                      | Notice to supplier; earnings written by `LedgerService::recordSale` to the ledger   |
| Earnings figure                         | Same ledger as Admin Finance (`LedgerService::balance`), not a separate number      |
| Shop contact, delivery and returns text | Shops page facts                                                                    |
| Shop paused or reopened by staff        | Supplier sees a banner and a notice (`ShopService`)                                 |
| Broker applications                     | Decisions notify the broker; the partnership appears in admin records               |
| Reviews                                 | A review a moderator hides disappears from the supplier's list, count and average   |

## 4. Data integrity rules in the Supplier Centre

- Saving a product form sends the stock the form was loaded with (`stock_loaded`). The server locks the row and applies only the supplier's change on top of the current stock, so a sale made while the form was open is not undone.
- Every stock change, from any source, goes through `StockObserver` and is written to `inventory_movements`. An adjustment needs a reason and records its author.
- A SKU is unique within one shop (`products_seller_sku_unique`), not across shops.
- Orders are never edited by the centre beyond the existing status step, which keeps its own checks.
- Paid orders with no earnings entry are counted on the Finances page, never hidden or invented.

## 4a. The product form

One page with five collapsible sections (Basic information is open; the others open on request, and by themselves when they hold an error). Compulsory fields carry a red asterisk: name, category, price, and stock when no options are used.

- One `description` field. `short_description` is no longer collected; stored values are kept.
- The form sends only the fields it shows. Fields it no longer shows (the product's own size and weight, `short_description`, `low_stock_threshold`) keep what is stored, because the controller only updates optional fields that the request contains.
- Photos are one gallery. The request carries the new files in order, `image_order` (a photo's id or `new:N`) for the full arrangement, and `image_cover` for the cover. Camera capture is an `<input capture>`.
- Delivery follows the shop's delivery policy; the product note is only for differences. Broker resale follows the partnership rules.
- `POST /seller/products/{product}/duplicate` copies details and options with no stock, no code and no photos, and the copy is reviewed like any new product.
- `POST /seller/products/import` (CSV, up to 200 rows, template at `/seller/products/import/template`) validates each row like the form, saves the good rows for review, and reports the rest by row number.

## 5. Reconciling paid orders that have no earnings

`php artisan shopmate:reconcile-ledger` reports paid orders that have no ledger entries.

- With no options it writes nothing and lists each order and the split that would be recorded.
- `--apply --reason="…"` records them. It copies the split stored on the order, never recalculates it, and uses `LedgerService::recordSale`, which is safe to repeat.
- An order whose stored split does not add up to the amount paid is left out and listed for Finance.
- Each recorded order writes a `ledger_reconciled` entry to the admin activity log, with the reason, amounts and order.
- When `APP_ENV=production` it also needs `--confirm-production`, after a backup has been taken and verified.
- `--limit` (default 500) caps one run.

It has not been run on production. The Reconciliation section in the Admin Centre counts the same orders. The older `shopmate:backfill ledger` step still exists for the first migration to the ledger and has neither a report mode nor an audit entry; prefer the command above.

## 6. Deferred functionality and open business decisions

| #    | Item                                                                                              | Why deferred                                                                                  | Decision needed from |
| ---- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------- |
| S-1  | Supplier replies to reviews                                                                       | Needs a moderation rule for replies                                                           | Product              |
| S-2  | Product drafts                                                                                    | Moderation workflow assumes submit equals review                                              | Product              |
| S-3  | Wholesale pricing, broker stock allocation, per-product broker markup, product visibility setting | Not approved. Partnership-level markup and archiving cover today's needs                      | Product              |
| S-4  | Payout timing, release rule, minimum and schedule                                                 | Policies off until a superadmin sets them (D-15)                                              | Finance, lead        |
| S-5  | Customer confirmation of delivery                                                                 | The supplier marks delivered today; a confirmation step changes when earnings can be released | Product, finance     |
| S-6  | Running the ledger reconciliation on production                                                   | Needs a verified backup and a finance decision on orders whose split does not add up          | Lead, finance        |
| S-7  | Buyer-request offers made from the Supplier Centre                                                | Offers are still made on the public request page                                              | Product              |
| S-8  | Storefront display of short description, SKU, weights and dimensions                              | Customer storefront is outside this assignment                                                | Storefront owner     |
| S-9  | Per-shop analytics from stored daily figures                                                      | `daily_metrics` is platform-wide; shop figures are worked out from orders on each request     | Later, if slow       |
| S-10 | Email or SMS for low stock and orders                                                             | In-app notices only (decision 4 in the implementation status)                                 | Product              |
| S-11 | Seller return decisions inside the centre                                                         | Still made on `/orders/{id}`                                                                  | Product              |

## 7. Tests

`tests/Feature/SupplierCentreTest.php` covers field persistence, stale-form stock, SKU rules, cross-shop access, stock reasons and actors, notices, finances, paging, reviews, shop pause, broker decisions, and the reconciliation command (report only, apply, repeat, production refusal).
