# Technical specification: batches A, B and C

Status: **for approval, 5 December 2026.** Nothing here is built. No migration file exists. It refines batches A, B and C of [migration-batches.md](migration-batches.md); where the two differ, this document is the newer proposal.

**Built since:** batches A to K and the Admin Centre now exist on `frontend/ciscocherop` (draft pull request #5). See [implementation-status.md](implementation-status.md) for what is built; this document remains the design record.

| Batch | Purpose                                                                       | Schema                                               |
| ----- | ----------------------------------------------------------------------------- | ---------------------------------------------------- |
| A     | Close accounts instead of deleting them; record what each order was sold at.  | Adds columns to `users` and `orders`.                |
| B     | One audit trail for staff decisions; a history for every order.               | Adds columns to `admin_actions`; new `order_events`. |
| C     | Make the database itself refuse deletes that would destroy financial history. | Changes 16 existing foreign keys to `restrict`.      |

## 1. Guarantees

| Requirement                                                   | How it is met                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Financial history cannot be destroyed by cascading deletes    | Today: `RecordRetention` (stage 1, built) refuses in the application. Batch C: every key from a money or trade record to its parent becomes `restrict`, so the database refuses too, including raw SQL. Batch A gives people a way to leave (closure) that never deletes.                                                         |
| Prices, fees, markups and details stay accurate after changes | Batch A copies the sale-time values onto the order at checkout and makes the money and snapshot columns read-only after creation. Products, shops, listings and settings can change freely without touching past orders.                                                                                                          |
| Closure respects privacy and retention                        | Closure removes sign-in and contact identifiers at once, hides the account from the marketplace, and keeps what financial and trade records need. Removing the remaining personal data (names, order delivery details, identity documents) waits for the retention periods, which are deferred (D-21).                            |
| Existing records are preserved                                | Every migration adds; none drops, renames or rewrites existing data. Batch C changes delete rules only.                                                                                                                                                                                                                           |
| No historical financial values are fabricated                 | Old orders are **not** backfilled with percentages, base prices or shop names, because the sale-time values were never stored. They are marked `snapshot_version = 0` ("recorded before snapshots"). Only facts already stored are copied (order creation and payment times into `order_events`). Screens label anything derived. |
| MariaDB 11.4 and SQLite                                       | Only portable column types; no `after()`, no `CHECK`, no generated columns, no `->change()`. Every name is under 64 characters. Batch C's drop-and-re-add was tried on SQLite (see §5.6); MariaDB is proved by the `mariadb` CI job before deployment.                                                                            |
| Partly completed migrations                                   | Every migration checks the current state (`hasColumn`, `hasTable`, `hasIndex`, current foreign-key rule) and does only what is missing, so it can be run again over a half-finished attempt. §6 gives the procedure.                                                                                                              |

## 2. Migration sequence

Each line is one migration file, in this order. Dates are placeholders; real names keep this order.

| #   | Migration                                       | Batch | Kind                    | Release |
| --- | ----------------------------------------------- | ----- | ----------------------- | ------- |
| 1   | `add_closure_columns_to_users_table`            | A     | Add columns             | R1      |
| 2   | `add_sale_snapshot_to_orders_table`             | A     | Add columns             | R1      |
| 3   | `add_subject_and_reason_to_admin_actions_table` | B     | Add columns and indexes | R1      |
| 4   | `create_order_events_table`                     | B     | New table               | R1      |
| 5   | `restrict_order_foreign_keys`                   | C     | Change 4 keys           | R2      |
| 6   | `restrict_stock_reservation_foreign_keys`       | C     | Change 2 keys           | R2      |
| 7   | `restrict_product_foreign_keys`                 | C     | Change 1 key            | R2      |
| 8   | `restrict_payout_foreign_keys`                  | C     | Change 1 key            | R2      |
| 9   | `restrict_broker_listing_foreign_keys`          | C     | Change 4 keys           | R2      |
| 10  | `restrict_broker_application_foreign_keys`      | C     | Change 2 keys           | R2      |
| 11  | `restrict_seller_profile_foreign_keys`          | C     | Change 1 key            | R2      |
| 12  | `restrict_supplier_application_foreign_keys`    | C     | Change 1 key            | R2      |

**R1** (batches A and B) is additive and can ship as one release. **R2** (batch C) ships separately, after R1 is live and its closure path is in use, in an agreed maintenance window. C depends on A: once deletes are refused by the database, closure must already exist as the way out.

---

## 3. Batch A — Account closure and immutable order snapshots

### 3.1 `users`: new columns (migration 1)

| Column          | Type                     | Null | Default | Index / key                                       | Meaning                                                |
| --------------- | ------------------------ | ---- | ------- | ------------------------------------------------- | ------------------------------------------------------ |
| `closed_at`     | `timestamp`              | yes  | null    | `users_closed_at_index`                           | When the account was closed. Null means open.          |
| `closed_reason` | `string(500)`            | yes  | null    | —                                                 | Why: the person's own words, or staff's reason.        |
| `closed_by`     | `foreignId` → `users.id` | yes  | null    | `users_closed_by_foreign`, **on delete set null** | Who closed it: the person themselves, or a superadmin. |
| `anonymised_at` | `timestamp`              | yes  | null    | —                                                 | When contact and sign-in identifiers were removed.     |

Each column is added only if `Schema::hasColumn` says it is missing. `down()` drops the key and the four columns.

### 3.2 `orders`: new columns (migration 2)

Existing columns already kept at sale and unchanged: `product_name`, `variant_label`, `quantity`, `unit_price`, `gross_amount`, `platform_fee_amount`, `broker_earning_amount`, `seller_net_amount`, `currency`, `shipping_address`, `shipping_city`, `shipping_phone`.

| Column                  | Type                  | Null | Default | Filled at checkout from                                                                                             |
| ----------------------- | --------------------- | ---- | ------- | ------------------------------------------------------------------------------------------------------------------- |
| `snapshot_version`      | `unsignedTinyInteger` | no   | `0`     | `1` for every new order. `0` marks orders recorded before snapshots existed.                                        |
| `base_unit_price`       | `decimal(12,2)`       | yes  | null    | The supplier's price per unit before any markup (variant price, else product price).                                |
| `broker_markup_percent` | `decimal(5,2)`        | yes  | null    | The listing's `markup_percent` when sold through a broker; null otherwise.                                          |
| `platform_fee_percent`  | `decimal(5,2)`        | no\* | null    | The platform charge percentage used for this order's split. \*Null only on old orders.                              |
| `shop_name`             | `string(255)`         | yes  | null    | `seller_profiles.business_name` at sale.                                                                            |
| `buyer_name`            | `string(255)`         | yes  | null    | The buyer's name at sale.                                                                                           |
| `broker_name`           | `string(255)`         | yes  | null    | The broker's name at sale, when there is one.                                                                       |
| `snapshot`              | `json`                | yes  | null    | Description, category, subcategory, product slug, primary image path, attribute values (`product_details`) at sale. |

All new columns are nullable (or defaulted), so existing rows stay valid. No index is needed: these columns are read with their order, never searched. `down()` drops them.

### 3.3 Immutability of the sale record (code, batch A)

- `Order` gets an `updating` guard. Once an order exists, it refuses changes to:
    - the parties: `buyer_id`, `seller_id`, `broker_id`, `product_id`;
    - the sale: `quantity`, `product_name`, `variant_label`, `snapshot`;
    - the money: `unit_price`, `gross_amount`, `platform_fee_amount`, `broker_earning_amount`, `seller_net_amount`, `currency`, `base_unit_price`, `broker_markup_percent`, `platform_fee_percent`;
    - the names: `shop_name`, `buyer_name`, `broker_name`.

    Status, payment fields and timestamps stay writable through the services that own them.

- The database may still set `broker_listing_id` and `product_variant_id` to null (their keys stay `set null`). The order keeps the listing's markup and the variant label in its own columns, so nothing is lost.
- The only permitted change to a personal field is a future `RecordRetention::redactOrderPersonalData()`. It will clear `buyer_name` and the delivery fields once the retention period for order data is approved (deferred, D-21).
- Corrections to money are never edits. They become reversing or adjusting entries in the ledger (batch G).

### 3.4 Snapshot writing (code, batch A)

- `BrokerPricingService::calculateOrderSplit()` already works out the base price and the platform-fee percentage, but throws them away. It will also return:
    - `base_unit_price`: the value it already calculates;
    - `platform_fee_percent`: the exact percentage it used;
    - `broker_markup_percent`: the listing's markup percentage, or null.

    The amounts are unchanged, and the existing callers ignore the extra keys.

- New `App\Support\OrderSnapshot::for($product, $variant, $listing, $buyer)` returns `shop_name`, `buyer_name`, `broker_name` and the `snapshot` JSON.
- `CheckoutController` merges both into the `Order::create` call it already makes, with `snapshot_version = 1`, inside the existing transaction. No payment logic changes.

### 3.5 Backfill for batch A

| Data                                                               | Backfill                              | Reason                                                                                                                                  |
| ------------------------------------------------------------------ | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `snapshot_version` on existing orders                              | None needed: the default `0` applies. | Marks them truthfully as recorded before snapshots.                                                                                     |
| `base_unit_price`, `broker_markup_percent`, `platform_fee_percent` | **None.**                             | Sale-time values were not stored. Today's product price, listing markup or setting may differ, so copying them would fabricate history. |
| `shop_name`, `buyer_name`, `broker_name`, `snapshot`               | **None.**                             | Today's names and descriptions may not be the ones at sale.                                                                             |
| Closure columns                                                    | None.                                 | No account is closed yet.                                                                                                               |

A read-only command, `shopmate:snapshot-report`, counts orders by `snapshot_version` so finance knows how many legacy orders exist. Screens show legacy orders with their stored amounts. Live product or shop details may be shown only under a label such as "Current shop name". A rate derived from stored amounts (for example fee ÷ gross) may be shown labelled "calculated", but it is never stored.

### 3.6 Account closure (code, batch A)

New `App\Services\AccountClosureService`, built on `RecordRetention` and `BusinessRoleService`:

| Method                                               | Rule                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `closureBlock(User): ?string`                        | Refuses: an account that is already closed; staff and superadmins (return them to customer first); any open business, meaning orders in `pending_payment`, `processing`, `shipped`, `needs_attention` or `disputed` as buyer, supplier or broker, payouts `pending` or `on_hold`, or support cases not `resolved`. The message names what to finish first.                            |
| `close(User $user, ?User $actor, string $reason)`    | In one transaction, with the user row locked: turn selling and broker access off through `BusinessRoleService`; archive the supplier's products and pause their listings; set `closed_at`, `closed_reason`, `closed_by`; then anonymise (below); remove sessions, passkeys, cart lines, wishlist entries and shop follows; write `admin_actions` (`account_closed`, with the reason). |
| `anonymise(User)` (called by `close`)                | Clears `email`, `mobile_number`, `google_id`, `phone`, `shipping_address`, `shipping_city`, `two_factor_*` and `remember_token`, and sets the password to a random hash, so sign-in is impossible and the email and phone can be registered again. Sets `anonymised_at`.                                                                                                              |
| Kept until the retention periods are approved (D-21) | `users.name` (it identifies the party to past orders, payouts and audit entries); order delivery details and snapshot names; the shop name; supplier application answers and identity documents. A later, approved `RecordRetention` job removes each when its period ends.                                                                                                           |

Enforcement:

- `User::isClosed()`.
- The existing `SignOutSuspendedUsers` middleware also signs out closed accounts.
- Every sign-in path (Fortify, phone, Google) refuses closed accounts.
- Closed suppliers' products stay out of `Product::published()`, because selling is off.
- Closure cannot be undone: once contact details are removed there is nothing to restore. The person has to confirm with their password; a superadmin closing an account must give a reason.

Entry points:

- Settings: **Close account** appears when `RecordRetention` refuses deletion and `closureBlock` allows closure. **Delete account** still deletes accounts with no history.
- Web: `POST settings/profile/close` (password confirmation).
- Super Admin Centre Users: `POST admin/users/{user}/close` (superadmin, reason required).
- Future API: `POST /api/v1/me/closure` and `POST /api/v1/admin/users/{id}/closure` (contracts in [openapi.yaml](openapi.yaml)).

### 3.7 Tests for batch A

- Closure:
    - keeps every order, payout, product, listing and audit row;
    - blocks sign-in on every route;
    - frees the email and phone for a new registration;
    - is refused for open orders, pending payouts, open cases, staff and already-closed accounts;
    - writes one audit entry.
- Every new order has `snapshot_version = 1` and correct snapshot values. A test checks that `base_unit_price × quantity + markup = gross`, and that the fee equals `gross × platform_fee_percent`, rounded as today.
- Changing the product price, the listing markup, the platform fee setting or the shop name afterwards leaves the order unchanged.
- Updating any immutable order column throws.
- Old orders keep `snapshot_version = 0` and null snapshot columns after migrating.
- Migrations 1 and 2 run twice without error.
- `FinancialRecordProtectionTest` and `BusinessAccessBypassTest` still pass.

---

## 4. Batch B — Audit trail and order history

### 4.1 `admin_actions`: new columns (migration 3)

Approved in principle: extend `admin_actions` rather than add a second audit table.

| Column         | Type                 | Null | Index                                                           | Meaning                                                                                                                 |
| -------------- | -------------------- | ---- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `subject_type` | `string(60)`         | yes  | `admin_actions_subject_index` on (`subject_type`, `subject_id`) | What was acted on: `supplier_application`, `product`, `campaign`, `payout`, `order`, `support_case`, `setting`, `user`. |
| `subject_id`   | `unsignedBigInteger` | yes  | (same)                                                          | Its id. No foreign key, because subjects live in different tables.                                                      |
| `reason`       | `string(1000)`       | yes  | —                                                               | The reason given, required by the service for consequential actions.                                                    |
| `actor_role`   | `string(20)`         | yes  | —                                                               | The actor's role at the time (`superadmin`, `operations`, …), or `console`.                                             |
| (index)        | —                    | —    | `admin_actions_action_index` on `action`                        | Filtering the Audit Logs page.                                                                                          |

Existing columns and rows are unchanged (`actor_id`, `target_user_id`, `action`, `details`, `created_at`). Old rows keep null subject, reason and role; they are not backfilled. **IP address is not added**: it is personal data, and its retention period is deferred (D-21).

Code:

- `AdminAction::record()` keeps its signature for existing callers.
- A new `AuditLog::record(?User $actor, AuditAction $action, ?Model $subject, ?User $target = null, ?string $reason = null, array $details = [])` writes the new columns.
- `AuditAction` is an enum of every action name, so names cannot drift between modules.

Actions recorded from batch B on:

- supplier application decisions (approve, reject, request changes);
- product and campaign moderation;
- payout hold;
- platform settings and document settings changes (with the old and new values);
- support case status changes;
- account closure;
- the existing access changes and suspensions.

`AdminAction` stays protected from deletion. An `updating` guard makes it append-only.

### 4.2 `order_events`: new table (migration 4)

| Column                | Type                      | Null | Default        | Key / index                                                                                        |
| --------------------- | ------------------------- | ---- | -------------- | -------------------------------------------------------------------------------------------------- |
| `id`                  | `id()`                    | no   |                | primary                                                                                            |
| `order_id`            | `foreignId` → `orders.id` | no   |                | `order_events_order_id_foreign`, **on delete restrict**                                            |
| `actor_id`            | `foreignId` → `users.id`  | yes  | null           | `order_events_actor_id_foreign`, on delete set null                                                |
| `actor_type`          | `string(20)`              | no   |                | `customer`, `supplier`, `broker`, `staff`, `system`, `payment_provider`                            |
| `type`                | `string(40)`              | no   |                | `created`, `payment_confirmed`, `payment_failed`, `status_changed`, `stock_shortfall`, `cancelled` |
| `from_status`         | `string(30)`              | yes  | null           |                                                                                                    |
| `to_status`           | `string(30)`              | yes  | null           |                                                                                                    |
| `from_payment_status` | `string(20)`              | yes  | null           |                                                                                                    |
| `to_payment_status`   | `string(20)`              | yes  | null           |                                                                                                    |
| `note`                | `string(500)`             | yes  | null           | A reason or a note from the supplier.                                                              |
| `meta`                | `json`                    | yes  | null           | For example `{ "backfilled": true, "source": "orders.paid_at" }`.                                  |
| `created_at`          | `timestamp`               | no   | `useCurrent()` | `order_events_order_id_created_at_index` on (`order_id`, `created_at`)                             |

There is no `updated_at`. `OrderEvent` uses `ProtectsHistory` and `ProtectedBuilder`, gets its rule in `RecordRetention` (never deleted), and has an `updating` guard. The migration is created only if `Schema::hasTable('order_events')` is false; each index is added only if `Schema::hasIndex` says it is missing.

Writers, all in the same transaction as the change they record:

| Where                                                       | Event                                                                        | Note                                                                                                                             |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `CheckoutController` (order created)                        | `created` → `pending_payment`                                                |                                                                                                                                  |
| `CheckoutController` (payment could not start)              | `cancelled`, payment → `failed`                                              |                                                                                                                                  |
| `FlutterwaveController` (payment verified)                  | `payment_confirmed` → `processing`, or `stock_shortfall` → `needs_attention` | **Touches payment code; needs approval** (payments are out of scope). It only adds an insert in the existing locked transaction. |
| `FlutterwaveController` (payment failed)                    | `payment_failed`                                                             | Same approval.                                                                                                                   |
| `Seller\OrderController` → new `OrderService::transition()` | `status_changed`                                                             | `OrderService` takes over the existing allowed-transition rules unchanged.                                                       |

### 4.3 Backfill for batch B

| Data                        | Backfill                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin_actions` new columns | None. Old rows stay as they are.                                                                                                                                                                                                                                                                                                                                                                     |
| `order_events`              | Optional command `shopmate:backfill-order-events`, run once, idempotent (skips orders that already have events). It records **only stored facts**: a `created` event at `orders.created_at`, and a `payment_confirmed` event at `orders.paid_at` when it is set. Both have `actor_type = system`, null statuses and `meta.backfilled = true`. No shipped, delivered or cancelled times are invented. |

### 4.4 Tests for batch B

- Each listed staff decision writes exactly one entry, with subject, reason and actor role. A missing reason is refused for reject, request-changes, hold and closure.
- Every order path writes its event in the same transaction; a rolled-back transaction leaves no event.
- Events and audit entries cannot be updated or deleted, singly or in bulk.
- The backfill runs twice without duplicating anything, and never sets a status.
- The Super Admin Centre Audit Logs page still shows old rows.

---

## 5. Batch C — Database-level protection

### 5.1 Keys changed from `cascade` to `restrict`

| #   | Table                   | Column                  | References            | Today    | After    | Migration |
| --- | ----------------------- | ----------------------- | --------------------- | -------- | -------- | --------- |
| 1   | `orders`                | `buyer_id`              | `users`               | cascade  | restrict | 5         |
| 2   | `orders`                | `seller_id`             | `users`               | cascade  | restrict | 5         |
| 3   | `orders`                | `product_id`            | `products`            | cascade  | restrict | 5         |
| 4   | `orders`                | `broker_id`             | `users`               | set null | restrict | 5         |
| 5   | `stock_reservations`    | `order_id`              | `orders`              | cascade  | restrict | 6         |
| 6   | `stock_reservations`    | `product_id`            | `products`            | cascade  | restrict | 6         |
| 7   | `products`              | `seller_id`             | `users`               | cascade  | restrict | 7         |
| 8   | `payouts`               | `user_id`               | `users`               | cascade  | restrict | 8         |
| 9   | `broker_listings`       | `broker_id`             | `users`               | cascade  | restrict | 9         |
| 10  | `broker_listings`       | `seller_id`             | `users`               | cascade  | restrict | 9         |
| 11  | `broker_listings`       | `product_id`            | `products`            | cascade  | restrict | 9         |
| 12  | `broker_listings`       | `broker_application_id` | `broker_applications` | cascade  | restrict | 9         |
| 13  | `broker_applications`   | `broker_id`             | `users`               | cascade  | restrict | 10        |
| 14  | `broker_applications`   | `seller_id`             | `users`               | cascade  | restrict | 10        |
| 15  | `seller_profiles`       | `user_id`               | `users`               | cascade  | restrict | 11        |
| 16  | `supplier_applications` | `user_id`               | `users`               | cascade  | restrict | 12        |

`orders.broker_id` becomes `restrict` because it says who earned the broker markup.

### 5.2 Keys deliberately unchanged

| Keys                                                                                                                                                                                        | Rule kept | Why                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `supplier_application_documents.supplier_application_id`, `supplier_application_events.supplier_application_id`                                                                             | cascade   | The application itself is now `restrict` from `users` and refused by `RecordRetention` once submitted. Only a draft can be deleted, and its draft documents and events go with it. This changes the earlier proposal, which made these `restrict`: that would make deleting a no-history account with a draft impossible. |
| `orders.broker_listing_id`, `orders.product_variant_id`, `stock_reservations.product_variant_id`                                                                                            | set null  | The order keeps the markup and the variant label itself (batch A).                                                                                                                                                                                                                                                        |
| `admin_actions.*`, every `reviewed_by`, `decided_by`, `closed_by`, `assigned_to`                                                                                                            | set null  | The decision stays; only the link to a deleted person goes. Accounts with history are closed, not deleted.                                                                                                                                                                                                                |
| `cart_items`, `wishlists`, `shop_follows`, `passkeys`, `store_messages`, `request_offers`, `sourcing_requests`, `product_reviews`, `campaigns`, `campaign_product`, `support_cases.user_id` | cascade   | Personal or non-financial data. Accounts that have them alongside history are closed, not deleted, so these only cascade for accounts with no history.                                                                                                                                                                    |

### 5.3 Effect on existing code

`RecordRetention::deleteAccount()` deletes the person's draft supplier applications explicitly (allowed by its own rule), and then the user. With key 16 as `restrict`, the database would otherwise refuse. No other code deletes any of these rows (see the entry-point review in [data-protection.md](data-protection.md)).

### 5.4 How each migration works (re-runnable)

One shared helper, `Database\Migrations\Support\RestrictForeignKeys::apply(string $table, array $columns)`. For each `column => referenced table`:

1. Read the current keys with `Schema::getForeignKeys($table)`.
2. If the column's key exists and its delete rule is already `restrict` (compared case-insensitively), skip it.
3. If it exists with another rule, `dropForeign([$column])`. On MariaDB this drops `<table>_<column>_foreign`, the name Laravel generated originally. On SQLite the table is rebuilt.
4. Add `foreign($column)->references('id')->on($referenced)->restrictOnDelete()`, with the same generated name.

All of one table's columns go in one `Schema::table` call, so SQLite rebuilds each table once.

- **If a run stops** between the drop and the add, the next run finds the key missing and adds it.
- **`down()`** applies the same helper with each key's previous rule (cascade, or set null for key 4). It is for local and staging use; production recovery rolls forward (§6).

### 5.5 Before running batch C

- A read-only command, `shopmate:check-foreign-keys`, lists every row whose parent is missing for the 16 keys. It must report zero. The existing keys already prevent orphans, so a non-zero result means data was imported with checks off. Each orphan goes to a person; **nothing is deleted automatically**.
- The command also prints each key's current name and rule from the live database, so the names the helper will drop are confirmed rather than assumed.

### 5.6 Evidence so far

Tried on a throwaway in-memory SQLite database built from the current migrations (scratch script, not part of the repository):

- After `dropForeign(['buyer_id'])` and re-adding it with `restrictOnDelete()`, `orders` kept all 6 indexes, all 6 foreign keys and its rows.
- The database refused a raw delete of the buyer.
- Deleting the seller, whose key was still `cascade` in that test, still deleted the order. That is why all 16 keys must change in the same release.

MariaDB is verified by the `mariadb` CI job on the pull request that adds the migrations. Nothing is deployed until that job passes.

### 5.7 Production behaviour on MariaDB 11.4

- `DROP FOREIGN KEY` is a metadata change.
- `ADD FOREIGN KEY` with foreign-key checks on copies the table and checks every row. Writes to that table wait meanwhile. The deployment already runs migrations in maintenance mode, so there are no writes.
- Current table sizes make each copy short; measure on a production-sized copy first.
- **Do not** turn `foreign_key_checks` off to speed this up: it would skip the row check that proves no orphans exist.
- Laravel's foreign-key indexes (`orders_buyer_id_foreign` and others) are kept and reused.
- MariaDB cannot roll back DDL: each statement commits on its own, which is why every step is re-runnable.

### 5.8 Tests for batch C

- On SQLite and MariaDB (both CI jobs):
    - after migrating, each of the 16 keys reports `restrict`, and the unchanged keys keep their rules;
    - a raw `DB::table('users')->delete()` of a buyer, a supplier or a broker with orders throws;
    - so do raw deletes of a product with orders and of an order with a reservation;
    - an account with no history, including one with a draft application, is still deleted by `RecordRetention`.
- Re-running each migration changes nothing. Dropping one key by hand and re-running restores it.
- `MigrationIdentifierLengthTest`, `FinancialRecordProtectionTest` and the full suite pass.

---

## 6. Deployment and recovery

### 6.1 Before each release

1. Both CI jobs (`ci`, `mariadb`) pass on the pull request.
2. Run the migrations against a copy of the production database restored to a local MariaDB 11.4. It holds personal data: use an encrypted disk and delete it afterwards. Record the duration of each migration, and the results of `shopmate:check-foreign-keys` and `shopmate:snapshot-report`.
3. Confirm a recent backup exists and that there is disk space for the extra backup the deployment takes (see `docs/DEPLOYMENT.md`).

### 6.2 Release order

| Release    | Contents                                                                         | Window                                        |
| ---------- | -------------------------------------------------------------------------------- | --------------------------------------------- |
| R1         | Migrations 1–4 with their code: closure, snapshots, audit columns, order events. | Normal manual deployment.                     |
| (after R1) | Optional `shopmate:backfill-order-events`, run once by hand.                     | Any time; idempotent.                         |
| R2         | Migrations 5–12, after `shopmate:check-foreign-keys` reports zero on production. | Agreed maintenance window; manual deployment. |

The deployment workflow already takes a backup (`held-…`), turns on maintenance mode, runs `migrate --force`, and keeps the site in maintenance if a migration fails. Nothing in this plan changes `deploy.yml`.

### 6.3 If a migration stops part-way

| Situation                                                      | State left                                         | What to do                                                                                                                                                                                                                       |
| -------------------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An add-columns migration (1–3) fails after some columns        | Some columns exist; the migration is not recorded. | Find the cause in the log. Fix forward and re-run with the workflow's **force** option: the `hasColumn` checks add only what is missing.                                                                                         |
| `create_order_events_table` fails after the table was created  | Table exists, index may be missing.                | Re-run: `hasTable` skips creation, and `hasIndex` adds the missing index.                                                                                                                                                        |
| A batch C migration fails between dropping and re-adding a key | That key is missing; the table is unprotected.     | Re-run at once. The helper sees the missing key and adds it with `restrict`. Until then the site stays in maintenance, so nothing can be deleted.                                                                                |
| A batch C migration fails because rows have no parent          | The key is missing.                                | Do not delete rows to get past it. Take the orphan list to a person and resolve it (restore the parent from backup, or another approved fix), then re-run.                                                                       |
| The cause is unclear or the data looks wrong                   | Any.                                               | Restore the `held-` backup taken just before, then roll back the code, following "A migration failed" in `docs/DEPLOYMENT.md`. Drop and recreate the database before restoring, so tables the failed run created do not survive. |

After any recovery: `artisan migrate:status`, check the 16 rules with `shopmate:check-foreign-keys`, check the site, then `artisan up`.

### 6.4 Rolling back

- **R1:** revert the code. Old code ignores the new columns and table, so they can stay until a later release removes them, if that is ever wanted. Closures that already happened cannot be reversed by design.
- **R2:** keeping `restrict` is safe for old code, because `RecordRetention` already refuses these deletes. Returning any key to `cascade` would reopen the risk, and needs the same approval as batch C.

## 7. Shared services and interfaces affected

| Service or file                                                                                            | Batch   | Change                                                                                                      |
| ---------------------------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------- |
| `RecordRetention`                                                                                          | A, B, C | Rules for `OrderEvent`; deletes draft applications before the user (C); future redaction method (deferred). |
| `AccountClosureService` (new)                                                                              | A       | Closure and anonymisation.                                                                                  |
| `BusinessRoleService`                                                                                      | A       | Called by closure to turn selling and broker access off.                                                    |
| `BrokerPricingService::calculateOrderSplit`                                                                | A       | Also returns the base price and percentages it already calculates.                                          |
| `OrderSnapshot` (new), `CheckoutController`                                                                | A, B    | Writes the snapshot and the `created` event.                                                                |
| `Order` model                                                                                              | A       | `updating` guard on sale columns.                                                                           |
| `User` model, `SignOutSuspendedUsers`, sign-in paths                                                       | A       | `isClosed()`; closed accounts cannot sign in.                                                               |
| `AuditLog`, `AuditAction` (new), `AdminAction`                                                             | B       | Subject, reason, actor role; append-only.                                                                   |
| `OrderService` (new), `Seller\OrderController`                                                             | B       | Status changes with events.                                                                                 |
| `FlutterwaveController`                                                                                    | B       | Event inserts only. **Needs approval** (payments).                                                          |
| Migration helper `RestrictForeignKeys` (new)                                                               | C       | Re-runnable key changes.                                                                                    |
| Commands `shopmate:snapshot-report`, `shopmate:backfill-order-events`, `shopmate:check-foreign-keys` (new) | A, B, C | Read-only reports and the one factual backfill.                                                             |

| Interface                    | What it gains                                                                                                              |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Customer settings and orders | Close account; order history with a timeline; orders show what was paid even after products change.                        |
| Supplier Centre              | Orders show the sale-time shop, price and fee; a status history; closing a shop account keeps its sales record.            |
| Broker Centre                | Earnings tied to orders that can no longer be orphaned; the markup at sale is shown.                                       |
| Operations, Support, Finance | Order timelines; every decision recorded with a reason.                                                                    |
| Super Admin Centre           | Users: closure. Orders: snapshots and timelines. Audit Logs: subject, reason and role. Finance pages: trustworthy history. |
| Future mobile app and API    | The same services through `/api/v1` (see [api-reference.md](api-reference.md)); nothing re-implemented.                    |

## 8. Decisions this specification needs

| Decision                                                                                                                                    | Recommendation                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Approve R1 (migrations 1–4) as specified                                                                                                    | Approve.                                                                                          |
| Allow event inserts in `FlutterwaveController` (payments are otherwise out of scope)                                                        | Approve: an insert in the existing locked transaction, with no change to verification or amounts. |
| Closure anonymises contact and sign-in identifiers at once, and keeps names, delivery details and documents until retention periods are set | Approve; retention periods stay deferred (D-21).                                                  |
| Run the optional factual `order_events` backfill                                                                                            | Approve, or skip: screens work without it.                                                        |
| Approve R2 (the foreign-key decision) and a maintenance window                                                                              | Approve once R1 is live and the foreign-key check reports zero.                                   |
| Keep application documents and events on `cascade` from the application                                                                     | Approve (see §5.2).                                                                               |
