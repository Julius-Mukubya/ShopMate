# Financial and transactional data protection

Status: **Stage 1 is built** (approved 5 December 2026). Stages 2–6 are proposed; account closure is approved in principle but not built. No migration has been written or run, and no foreign key has changed.

This document answers why deleting a user or a product deletes paid orders, and proposes a permanent fix. It covers historical orders and order items, payment records, supplier and broker earnings, refunds and settlements, financial audit records, and the product descriptions, quantities and prices an order was sold at.

## 1. What happens today

### Proof

The deletions below were run on a throwaway in-memory SQLite database built from the current migrations (branch `frontend/ciscocherop`, 4 December 2026). Each order was paid and delivered.

| Action                           | Result                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| A customer deletes their account | Both of the customer's paid orders were deleted. The supplier lost the sale record.            |
| A supplier deletes their account | The supplier's products, every order for them, and a pending payout were deleted.              |
| A broker deletes their account   | The order was kept, but `broker_id` became empty: the broker earning (UGX 1,000) has no owner. |
| A product row is deleted         | Every order for that product was deleted.                                                      |

MariaDB enforces foreign keys the same way, so production behaves identically.

### How a person can trigger it

- **Settings → Delete account** (`DELETE settings/profile`, `Settings\ProfileController::destroy`) calls `$user->delete()` for any account, including suppliers and brokers with paid orders. This is the live risk.
- No screen deletes a product: suppliers archive (`archived_at`). But nothing stops a product row being deleted by a script, a seeder, a console session or a future feature, and the database would then delete its orders.
- No model uses `SoftDeletes`. No model blocks its own deletion.

### Root cause: cascading foreign keys

| Table and column                                                                         | Rule today | What is lost when the parent row is deleted                                                |
| ---------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------ |
| `orders.buyer_id` → users                                                                | cascade    | The customer's orders, with their amounts and split                                        |
| `orders.seller_id` → users                                                               | cascade    | Every order the supplier sold, including broker sales                                      |
| `orders.product_id` → products                                                           | cascade    | Every order for the product                                                                |
| `products.seller_id` → users                                                             | cascade    | The products, and through them their orders                                                |
| `payouts.user_id` → users                                                                | cascade    | Payout history                                                                             |
| `stock_reservations.order_id` → orders                                                   | cascade    | The stock hold and commit record                                                           |
| `broker_listings.*` → users, products, partnerships                                      | cascade    | The listing an order was sold through (`orders.broker_listing_id` becomes empty)           |
| `broker_applications.*` → users                                                          | cascade    | The partnership and the markup limit agreed                                                |
| `support_cases.user_id` → users                                                          | cascade    | Support history, including payment complaints                                              |
| `product_reviews.*`, `campaigns.seller_id`, `request_offers.user_id`, `store_messages.*` | cascade    | Reviews, campaigns, offers, messages                                                       |
| `supplier_applications.user_id` → users                                                  | cascade    | The verification record and its private documents (database rows only; files stay on disk) |
| `orders.broker_id` → users                                                               | set null   | Who earned the broker markup                                                               |
| `orders.broker_listing_id`, `orders.product_variant_id`                                  | set null   | Which listing and variant were sold                                                        |

Rules that are already safe: `admin_actions.actor_id` and `target_user_id` (set null, row kept), every `reviewed_by` and `decided_by` (set null).

### What an order already keeps (snapshots)

`orders` already copies `product_name`, `variant_label`, `quantity`, `unit_price`, `gross_amount`, `platform_fee_amount`, `broker_earning_amount`, `seller_net_amount` and `currency`. It does **not** keep: the shop name, the product description, the category, the image, the base price before markup, the broker markup percentage, the platform fee percentage used, or the buyer's name. The delivery address and phone are kept.

## 2. Principles of the fix

1. **Money and trade records are permanent.** Orders, payment attempts, ledger entries, payouts, refunds, settlements and their audit records are never deleted, by a person or by the database.
2. **People leave; their history stays.** An account with trade history is _closed_: it can no longer sign in, its personal details are removed, and its records stay linked to a row that says "Former customer" or the shop name kept at the time.
3. **Products are archived, never deleted, once anything refers to them.**
4. **History does not depend on live rows.** Every order keeps a snapshot of what was sold, by whom, at what price and with what split, so editing or archiving a product or shop never changes a past order.
5. **Financial rows are append-only.** Corrections are new rows (reversals, adjustments), never edits.
6. **The database enforces it, and the application explains it.** Foreign keys use `restrict` so the database refuses a delete that would lose history; the application never attempts one, and shows a plain reason.

## 3. Proposed solution, in stages

Each stage is independent and can be approved separately. Stage 1 needs **no schema change**.

### Stage 1 — Stop the application from deleting history (code only) — Built

All rules live in one shared service, `App\Services\RecordRetention`. Every protected model asks it before a row is removed, so a new screen, console command, job or script cannot skip it.

| Part                                    | What it does                                                                                                                                                                                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `RecordRetention::accountDeletionBlock` | Refuses an account that has orders (bought, sold or brokered), payouts, a shop or products, broker partnerships or listings, a submitted supplier application, open support cases, or decisions in the audit history. Staff accounts are refused until a superadmin makes them a customer. |
| `RecordRetention::productDeletionBlock` | Refuses a product with orders, stock reservations, broker listings, reviews or campaigns, and says to archive it instead.                                                                                                                                                                  |
| `RecordRetention::deletionBlock`        | The answer for every protected model: orders, payouts, stock reservations, `admin_actions` and application events are never deleted; submitted applications, ordered variants, shops with products or orders, listings with orders and partnerships with listings are kept.                |
| `App\Models\Concerns\ProtectsHistory`   | Runs the check inside `performDeleteOnModel`, which `delete()`, `deleteQuietly()` and `destroy()` all reach, so turning events off does not skip it.                                                                                                                                       |
| `App\Models\Builders\ProtectedBuilder`  | Refuses bulk `delete()`, `forceDelete()` and `truncate()` on protected models, including through relations (`$user->orders()->delete()`).                                                                                                                                                  |
| `ProtectedRecordException`              | Carries the plain reason; a form gets it as an error, a JSON client gets `409` with `{ "message" }`.                                                                                                                                                                                       |
| Settings → Delete account               | Refused before signing out, with the reason shown on the form. The page reads `deletionBlock` and explains instead of offering a button that would fail. Accounts with no history are still deleted, and their draft application files are removed from disk.                              |

Protected models: `User`, `Product`, `ProductVariant`, `Order`, `Payout`, `StockReservation`, `AdminAction`, `SupplierApplication`, `SupplierApplicationEvent`, `SellerProfile`, `BrokerListing`, `BrokerApplication`.

**Entry points reviewed** (5 December 2026): the only route that deleted accounts was Settings → Delete account. No admin screen, Super Admin Centre page, console command, seeder or bulk action deletes accounts, products, orders or payouts. The remaining `DELETE` routes remove cart lines, wishlist entries, a supplier's own campaign and a document from an application still being edited. A test lists every application `DELETE` route, so a new one cannot be added without review.

**Removing a product from sale** keeps its history: the supplier archives it (`seller/products/{product}/archive`), and suspending or turning off a supplier hides all their products. Archived products drop out of `Product::published()`.

**What stage 1 does not cover:** a raw `DB::table(...)->delete()` or a SQL session still cascades through the database. Only stage 3 closes that. Application documents are not yet protected after submission; that waits for the retention decision (D-21).

Tests: `tests/Feature/FinancialRecordProtectionTest.php` (19 tests). With the guards switched off, 12 of them fail.

### Stage 2 — Account closure instead of deletion (additive schema)

| Migration (proposed)   | Change                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `add_closure_to_users` | `closed_at timestamp null`, `closed_reason string(500) null`, `anonymised_at timestamp null`, index on `closed_at` |

`AccountClosureService::close(User $user, ?User $actor, string $reason)` (building on `RecordRetention`):

- signs the account out everywhere, sets `closed_at`;
- replaces `name` with "Former customer" (or the shop name for suppliers), clears `email`, `mobile_number`, `google_id`, `phone`, shipping fields, two-factor secrets and passkeys, sets an unusable password, and sets `anonymised_at`;
- turns off selling and broker access through `BusinessRoleService`, so products and listings stop selling;
- keeps orders, payouts, ledger rows and audit rows untouched;
- writes an `admin_actions` entry (`account_closed`).

The customer-facing **Delete account** button then closes the account instead of deleting it whenever Stage 1 would refuse. Uniqueness on `email` and `mobile_number` is unaffected because closure clears them.

### Stage 3 — Database-level protection (changes foreign keys)

> Specified exactly as batch C in [batches-a-b-c-specification.md](batches-a-b-c-specification.md). Refinement: application documents and events keep `cascade` from their application (the application itself becomes `restrict`), and `orders.broker_id` plus the broker partnership and listing keys also become `restrict`.

| Migration (proposed)                     | From → to                                                                                                                                                |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `restrict_order_foreign_keys`            | `orders.buyer_id`, `orders.seller_id`, `orders.product_id`: cascade → **restrict**                                                                       |
| `restrict_payout_foreign_keys`           | `payouts.user_id`: cascade → **restrict**                                                                                                                |
| `restrict_product_owner_foreign_key`     | `products.seller_id`: cascade → **restrict**                                                                                                             |
| `restrict_stock_reservation_foreign_key` | `stock_reservations.order_id`: cascade → **restrict**                                                                                                    |
| `restrict_listing_and_partnership_keys`  | `broker_listings.broker_id`, `seller_id`, `product_id`, `broker_application_id` and `broker_applications.broker_id`, `seller_id`: cascade → **restrict** |
| `restrict_support_case_user_key`         | `support_cases.user_id`: cascade → **restrict**                                                                                                          |

Kept as cascade on purpose (no history value, personal data): `cart_items`, `wishlists`, `shop_follows`, `passkeys`, `sessions`, `phone_codes`.

**Migration impact.**

- These migrations change constraints, not data. No row is changed or removed.
- MariaDB 11.4 needs `DROP FOREIGN KEY` then `ADD CONSTRAINT`. Each change briefly locks the table; on today's data volume this is seconds. Run them in the manual deployment window.
- SQLite rebuilds the table to change a foreign key. Laravel does this automatically; CI covers it.
- Each migration checks the current constraint first, so it can run again after a half-finished attempt (MariaDB cannot roll back schema changes). Constraint names stay within 64 characters, and `MigrationIdentifierLengthTest` covers them.
- Rollback restores the cascade rule. Rolling back is safe because it only loosens a constraint.
- Must run **after** Stage 1, otherwise **Delete account** would fail with a database error instead of a clear message.

### Stage 4 — Complete order snapshots (additive schema)

| Migration (proposed)          | Columns on `orders` (all nullable, filled for new orders)                                                                                                                                                                                                                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add_sale_snapshot_to_orders` | `shop_name string(160)`, `buyer_name string(160)`, `base_unit_price decimal(12,2)`, `broker_markup_percent decimal(5,2)`, `platform_fee_percent decimal(5,2)`, `snapshot json` (product description, category, primary image path, SKU or variant attributes, broker display name) |

- Filled by the checkout service at the moment the order is created, in the same transaction.
- Existing orders: **no backfill** of sale-time values. They keep `snapshot_version = 0` and empty snapshot columns, because today's product, shop, listing or settings may differ from the sale. Screens show the stored amounts and label any live detail as current (see [batches-a-b-c-specification.md](batches-a-b-c-specification.md), §3.5).
- Product images referenced by snapshots are excluded from `shopmate:prune-product-images`.

### Stage 5 — Append-only money records (new tables, see module 8)

`payment_attempts`, `ledger_entries`, `payout_items`, `refunds`, `settlements`, all with `restrict` foreign keys and model guards that refuse updates to amounts and refuse deletes. Corrections are reversing entries. These are designed in [database-schema.md](database-schema.md#8-payments-commissions-earnings-payouts-refunds-and-settlements) and need the separate financial-policy approvals listed in [decisions.md](decisions.md).

### Stage 6 — Order items (when grouped checkout is approved)

Today one `orders` row is one item. If one payment for a whole cart is approved (D-11), each `orders` row becomes one supplier's order and lines move to `order_items`, each with its own snapshot. Existing orders map one-to-one to a single item, so no history is rewritten. See module 7.

## 4. Soft deletes: where and where not

| Record                                                  | Recommendation                                                                                                                                      |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Users                                                   | No `SoftDeletes`. Use closure (Stage 2): soft-deleted users would still hold unique emails and phones, and every query would need to remember them. |
| Products                                                | Keep `archived_at` (already used everywhere). Add the delete guard.                                                                                 |
| Variants                                                | Keep `archived_at`. `orders.product_variant_id` stays set-null, because the variant label is snapshotted.                                           |
| Orders, payments, ledger, payouts, refunds, settlements | Never deleted. No soft delete either: a hidden money row is still a risk.                                                                           |
| Campaigns, reviews, messages                            | Status columns (`removed`, `hidden`) rather than deletion, so moderation keeps a trace.                                                             |

## 5. Retention

- Financial and order records: kept for at least the period Ugandan tax law requires (commonly five years; to be confirmed by the business's accountant), then reviewed. Not deleted automatically.
- Identity documents from onboarding: kept while the business is active and for an approved period after closure (D-21), then the files are deleted and the database row keeps only type, date and who checked it.
- Personal data of closed accounts: removed at closure (Stage 2), except what an order must keep to stay a valid record (buyer name on the order snapshot, delivery address on the order).

## 6. Tests to add with each stage

- Deleting an account with orders, payouts, products, listings or an approved application is refused and changes nothing.
- Deleting an account with no history still works.
- Closing an account removes personal fields, keeps every order and payout, and stops products and listings selling.
- A product with orders cannot be deleted; archiving still works.
- An order shows the same name, price and split after the product, the shop and the broker listing are edited or archived.
- On MariaDB 11.4: every changed foreign key refuses the delete it should refuse.
