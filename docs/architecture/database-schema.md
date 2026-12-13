# Database schema and module design

Status: Phase 2 architecture, revised 4 December 2026 after the Super Admin Centre was restored and the business-access fix. See [README.md](README.md) for the labels **Existing**, **Needs change**, **Proposed** and **Future**.

This is the shared design for the whole application: customers, suppliers, brokers, administrators and staff. Every developer builds on these tables and services instead of creating their own. Each of the 13 modules below lists:

- **Tables**: existing and proposed, with columns, types, nullability, keys, constraints and indexes.
- **Relationships** and **delete rules**.
- **Statuses** and their transitions (full list in [business-rules.md](business-rules.md)).
- **Shared services**: the one place the module's rules live.
- **Permissions**: summary; full matrix in [permissions-matrix.md](permissions-matrix.md).
- **Endpoints**: summary; contracts in [api-reference.md](api-reference.md) and [openapi.yaml](openapi.yaml).

All proposed changes are **additive**: no applied migration is rewritten, no column is dropped or renamed, no data is deleted. Changing an existing foreign key from cascade to restrict is the only alteration proposed, and it is covered in [data-protection.md](data-protection.md).

## Conventions for every table

| Topic          | Convention                                                                                                                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keys           | `id` big integer auto increment. Foreign keys `<singular>_id` with a database constraint.                                                                                                 |
| Delete rules   | Money, trade and audit rows: `restrict`. Personal convenience rows (cart, wishlist, follows, sessions): `cascade`. Optional references to people (reviewer, actor): `set null`.           |
| Public IDs     | Records people quote carry a unique `reference` (`APP-…`, `SM-…`, `PAY-…`, `REF-…`, `DSP-…`). Never expose sequential IDs as the only identifier.                                         |
| Money          | `decimal(12,2)` in UGX, plus `currency char(3) default 'UGX'` where a provider is involved. Never floats. Percentages `decimal(5,2)`.                                                     |
| Status         | `string` backed by a PHP enum in `app/Enums`. Every status change on a business record is written to that record's history table.                                                         |
| Time           | `timestamps()` on every table; history and ledger tables have `created_at` only and are never updated.                                                                                    |
| Snapshots      | Orders, order items, ledger entries and payouts copy the names, prices and percentages they depend on.                                                                                    |
| Private files  | Identity and business documents on the private disk (`config('onboarding.disk')`), served only through authorized routes.                                                                 |
| Names          | Table, column, index and foreign key names within 64 characters (MariaDB); long indexes get explicit short names. Migrations check `Schema::hasTable` / `hasIndex` so they can run again. |
| Database words | The database keeps `seller` (`seller_id`, `seller_profiles`) and `broker_applications`. In code, screens and these documents they are **supplier** and **partnership**.                   |

## Module map

| #   | Module                                                         | Existing tables                                                                                              | Proposed tables or columns                                                                                                                   |
| --- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Authentication, users, roles and permissions                   | `users`, `passkeys`, `sessions`, `password_reset_tokens`, `phone_codes`                                      | `users.closed_at`, `closed_reason`, `anonymised_at`; `user_addresses`                                                                        |
| 2   | Supplier and broker onboarding                                 | `supplier_applications`, `supplier_application_events`                                                       | `supplier_applications.kind`; `broker_profiles`                                                                                              |
| 3   | Verification and document management                           | `supplier_application_documents`, document rules in `platform_settings`                                      | `document_reviews`; `verification_badges` (future)                                                                                           |
| 4   | Shops and supplier–broker partnerships                         | `seller_profiles`, `broker_applications` (partnerships), `shop_follows`                                      | location and status columns on `seller_profiles`; `partnership_events`                                                                       |
| 5   | Products, categories, attributes, variants and inventory       | `products`, `product_images`, `product_variants`, `product_details`, `stock_reservations`, `broker_listings` | `categories`, `category_attributes`, `inventory_movements`, `product_moderation_events`                                                      |
| 6   | Carts, wishlists and buyer requests                            | `cart_items`, `wishlists`, `sourcing_requests`, `request_offers`                                             | `request_offers.order_id`                                                                                                                    |
| 7   | Orders and fulfilment                                          | `orders`                                                                                                     | sale snapshot columns; `order_events`; `checkouts` and `order_items` (on approval); `return_requests`                                        |
| 8   | Payments, commissions, earnings, payouts, refunds, settlements | money columns on `orders`, `payouts`                                                                         | `payment_attempts`, `ledger_entries`, `settlements`, `payout_accounts`, `payout_items`, `refunds`                                            |
| 9   | Delivery and future rider integration                          | delivery columns on `orders`                                                                                 | `deliveries`, `delivery_events`; riders (future)                                                                                             |
| 10  | Reviews, ratings and content moderation                        | `product_reviews`                                                                                            | review columns; `content_reports`, `moderation_actions`; `shop_reviews` (future)                                                             |
| 11  | Notifications, messaging and support                           | `notifications`, `store_messages`, `support_cases`                                                           | `conversations`, `conversation_participants`, `messages`, `support_case_replies`, `disputes`, `dispute_evidence`, `notification_preferences` |
| 12  | Campaigns, promotions and featured listings                    | `campaigns`, `campaign_product`                                                                              | `banners`, `featured_placements`, `announcements`; promotion codes (future)                                                                  |
| 13  | Analytics, platform settings and audit logs                    | `platform_settings`, `admin_actions`                                                                         | audit columns on `admin_actions`; `daily_metrics`                                                                                            |
| —   | Framework                                                      | `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`                                                 | none                                                                                                                                         |

---

## 1. Authentication, users, roles and permissions

### `users` — Existing, needs change

| Column                                                                      | Type                                | Null | Notes                                                                                                                                    |
| --------------------------------------------------------------------------- | ----------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                        | bigint PK                           | no   |                                                                                                                                          |
| `name`                                                                      | string                              | no   |                                                                                                                                          |
| `email`                                                                     | string, unique                      | yes  | Nullable since phone sign-in.                                                                                                            |
| `email_verified_at`                                                         | timestamp                           | yes  |                                                                                                                                          |
| `mobile_number`                                                             | string(20), unique                  | yes  | Normalised Ugandan number for SMS sign-in.                                                                                               |
| `mobile_verified_at`                                                        | timestamp                           | yes  | One-time code verification is optional.                                                                                                  |
| `google_id`                                                                 | string, unique                      | yes  |                                                                                                                                          |
| `password`                                                                  | string                              | no   | Hashed.                                                                                                                                  |
| `two_factor_secret`, `two_factor_recovery_codes`, `two_factor_confirmed_at` | text, text, timestamp               | yes  | Fortify.                                                                                                                                 |
| `role`                                                                      | string, indexed, default `customer` | no   | `UserRole`: `customer`, `seller`, `broker`, `superadmin`, `operations`, `support`, `finance`. **The source of truth for business role.** |
| `can_sell`, `can_broker`                                                    | boolean, default false              | no   | **Legacy.** Still read by `User::businessRole()` when only one is set. Only ever written to turn access off (D-01).                      |
| `suspended_at`                                                              | timestamp                           | yes  | **Existing** (Super Admin Centre). Suspended accounts are signed out (`SignOutSuspendedUsers`) and their products stop selling.          |
| `suspension_reason`                                                         | string(500)                         | yes  | Required when suspending.                                                                                                                |
| `shipping_address`, `shipping_city`, `phone`                                | string                              | yes  | One saved delivery address and phone. Superseded by `user_addresses` (proposed).                                                         |
| `remember_token`, `created_at`, `updated_at`                                |                                     |      |                                                                                                                                          |

Not mass assignable: `role`, `can_sell`, `can_broker`, `suspended_at`. The model's `#[Fillable]` lists only name, email, password, shipping fields and phone.

**Proposed columns** ([data-protection.md](data-protection.md), stage 2):

| Column          | Type                     | Purpose                                                    |
| --------------- | ------------------------ | ---------------------------------------------------------- |
| `closed_at`     | timestamp, null, indexed | Account closed instead of deleted, because it has history. |
| `closed_reason` | string(500), null        |                                                            |
| `anonymised_at` | timestamp, null          | When personal fields were removed.                         |

### `user_addresses` — Proposed

| Column                  | Type              | Null | Notes                                          |
| ----------------------- | ----------------- | ---- | ---------------------------------------------- |
| `user_id`               | FK users, cascade | no   | Personal data; removed with the account.       |
| `label`                 | string(40)        | yes  | "Home", "Office".                              |
| `recipient_name`        | string(120)       | no   |                                                |
| `phone`                 | string(20)        | no   | Mandatory.                                     |
| `district`, `town`      | string(100)       | no   |                                                |
| `street`, `landmark`    | string(150)       | yes  |                                                |
| `latitude`, `longitude` | decimal(10,7)     | yes  |                                                |
| `is_default`            | boolean           | no   | One default per user, enforced in the service. |

Index `(user_id, is_default)`. Orders keep their own copy of the address, so editing an address never changes a past order.

### Framework tables — Existing

`passkeys` (cascade), `sessions` (`user_id` indexed, used to sign suspended users out), `password_reset_tokens`, `phone_codes` (hashed one-time codes with attempts and expiry).

### Shared services

| Service                                                                          | Status                      | Responsibility                                                                                                                              |
| -------------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `App\Support\BusinessAccess`                                                     | Existing                    | Every rule about who may be a supplier, a broker or staff, and the list of role conflicts.                                                  |
| `App\Services\BusinessRoleService`                                               | Existing (new in `c80d312`) | Every business-role change: restore or revoke selling, revoke broker, the console broker grant, staff role changes. Writes `admin_actions`. |
| `App\Services\RecordRetention`                                                   | Existing (stage 1)          | Whether any account, product or money record may be deleted. Every protected model asks it (`ProtectsHistory`, `ProtectedBuilder`).         |
| `User::businessRole()`, `canSell()`, `canBroker()`, `isStaff()`, `isSuspended()` | Existing                    | Read-only answers.                                                                                                                          |
| `EnsureRole`, `EnsureCapability`, `SignOutSuspendedUsers` middleware             | Existing                    | Route access and suspension.                                                                                                                |
| `AccountClosureService`                                                          | Proposed                    | Deletion block and account closure ([data-protection.md](data-protection.md)).                                                              |
| `AddressService`                                                                 | Proposed                    | Saved addresses.                                                                                                                            |
| Policies (`ProductPolicy`, `OrderPolicy`, …)                                     | Proposed                    | Ownership checks shared by web and JSON controllers (D-24).                                                                                 |

**Permissions:** a user manages their own profile; only the superadmin manages other accounts ([matrix](permissions-matrix.md)). **Endpoints:** [api-reference.md](api-reference.md), module 1.

---

## 2. Supplier and broker onboarding

### `supplier_applications` — Existing (preserve)

| Column group          | Columns                                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity and progress | `id`, `reference` (unique, 20), `user_id` (FK users, cascade, **→ restrict**, D-05), `status` (indexed), `current_step`                     |
| Shop                  | `shop_name`, `business_phone` (required), `category`, `operation_type`, `logo_path`, `description`, `business_email`, `social_links` (json) |
| Location              | `district`, `town`, `street`, `address`, `latitude`, `longitude`                                                                            |
| Person                | `legal_name`, `date_of_birth`, `nationality`, `relationship`, `phone_verified`, `id_type`, `id_number`                                      |
| Business registration | `is_registered`, `registered_name`, `registration_number`, `tin`, `licences`                                                                |
| Terms and decision    | `terms_accepted_at`, `terms_version`, `submitted_at`, `review_note`, `decided_by` (FK users, set null), `decided_at`                        |

Status (`SupplierApplicationStatus`): `draft → submitted → approved / rejected / changes_requested`; `changes_requested → submitted`. A rejected applicant may restart with a new draft. Index `(user_id, status)`.

**Proposed column:** `kind string(12) not null default 'supplier'` (`supplier` or `broker`), index `(kind, status)`. Broker onboarding then reuses the table, steps, documents, events, review page, notifications and approval flow (D-07). Broker applications use the contact and area step, the identity step and the terms; shop fields stay empty.

### `supplier_application_events` — Existing

History of each application: `supplier_application_id` (cascade, **→ restrict**), `actor_id` (set null), `type`, `from_status`, `to_status`, `note`, `meta` json, `created_at`. The pattern every other history table follows.

### `broker_profiles` — Proposed

Created when a broker application is approved.

| Column             | Type                         | Null | Notes                              |
| ------------------ | ---------------------------- | ---- | ---------------------------------- |
| `user_id`          | FK users, unique, restrict   | no   |                                    |
| `display_name`     | string(120)                  | no   | Shown on listings and share links. |
| `slug`             | string(140), unique          | yes  |                                    |
| `bio`              | text                         | yes  |                                    |
| `logo_path`        | string                       | yes  | Public disk.                       |
| `district`, `town` | string(100)                  | yes  |                                    |
| `phone`            | string(20)                   | no   | Mandatory, as for suppliers.       |
| `status`           | string(20), default `active` | no   | `active`, `paused`, `closed`.      |

### Shared services

| Service                                                     | Status   | Notes                                                                                                                                                          |
| ----------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SupplierApplicationService`                                | Existing | Start, save step, submit, request changes, reject, approve (sets `role`, creates the shop), restart. Generalised by `kind` when broker onboarding is approved. |
| `SupplierApplicationRules`, `SupplierApplicationView`       | Existing | Step validation and the review view model.                                                                                                                     |
| `BusinessAccess::supplierApplicationBlock`, `approvalBlock` | Existing | Who may apply, and who may be approved.                                                                                                                        |

**Rules:** an approved application is the only way to become a supplier (R2.1). Until broker onboarding exists, the console command is the only way to make a broker, and it follows the same rules (R1.3). **Endpoints:** [api-reference.md](api-reference.md), module 2.

---

## 3. Verification and document management

### `supplier_application_documents` — Existing

| Column                          | Type                | Notes                                                                                                             |
| ------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `supplier_application_id`       | FK, cascade         | **→ restrict** with the application (D-05).                                                                       |
| `type`                          | string(30)          | `id_front`, `id_back`, `registration_certificate`, `tin_certificate`, `licence`, `stock_photo`, `premises_photo`. |
| `disk`, `path`                  | string              | Private disk.                                                                                                     |
| `original_name`, `mime`, `size` | string, string, int |                                                                                                                   |

Which types are required, optional or off is kept in `platform_settings` and edited by the superadmin from the Centre's **Verification** page (`PATCH admin/settings/documents`). Business papers are only asked of registered businesses, and premises photos only of physical shops, warehouses and home-based traders.

### `document_reviews` — Proposed

A reviewer's decision on each document, so "ID checked by Grace on 3 Dec" is recorded.

| Column                             | Type               | Notes                                                       |
| ---------------------------------- | ------------------ | ----------------------------------------------------------- |
| `supplier_application_document_id` | FK, restrict       | Explicit short constraint name (`doc_reviews_document_fk`). |
| `reviewer_id`                      | FK users, set null |                                                             |
| `result`                           | string(20)         | `accepted`, `unreadable`, `mismatch`, `expired`.            |
| `note`                             | string(500), null  |                                                             |
| `expires_on`                       | date, null         | For licences and IDs with expiry.                           |
| `created_at`                       | timestamp          | Append-only.                                                |

### `verification_badges` — Future

Trust badges shown on shops (verified business, verified identity). The Centre's Verification page shows a sample of this today.

### Shared services

`SupplierDocumentStore` (Existing: private storage, upload, delete while editing), `SupplierDocuments` (Existing: document type definitions and rules), proposed `DocumentReviewService`. **Retention:** [data-protection.md](data-protection.md) and D-21. **Permissions:** the applicant (own), operations and superadmin.

---

## 4. Shops and supplier–broker partnerships

### `seller_profiles` — Existing, needs change

| Column                     | Type                         | Notes                                                                             |
| -------------------------- | ---------------------------- | --------------------------------------------------------------------------------- |
| `user_id`                  | FK users, unique, cascade    | **→ restrict** (D-05).                                                            |
| `business_name`            | string                       | Public shop name, set from the approved application.                              |
| `category`, `location`     | string, null                 | `location` is "Town, District" text.                                              |
| `description`, `logo_path` | text, string, null           |                                                                                   |
| `is_accepting_brokers`     | boolean, indexed             |                                                                                   |
| `broker_pricing_model`     | string, default `commission` | `commission`, `markup`, `both`. Commission is not used in the order split (D-09). |
| `default_commission_rate`  | decimal(5,2), default 10     | Unused by the split (D-09).                                                       |
| `max_markup_percent`       | decimal(5,2), default 20     | The supplier's markup limit, within the platform cap.                             |
| `min_order_value`          | decimal(12,2), default 0     |                                                                                   |
| `is_verified`              | boolean                      | Badge, set separately from approval.                                              |

**Proposed columns:** `district`, `town` (string(100)), `latitude`, `longitude` (decimal(10,7)), `phone` (string(20)), `email`, `slug` (unique), `status` (`active`, `paused`, `closed`, default `active`). Today a shop's visibility comes from the owner's `role`, `can_sell` and `suspended_at` (`Product::scopePublished`); `status` would let a supplier pause a shop without losing selling rights.

### `broker_applications` — Existing (partnerships)

An approved broker asking one supplier for permission to resell. Not broker account approval.

| Column                                                               | Notes                                                  |
| -------------------------------------------------------------------- | ------------------------------------------------------ |
| `broker_id`, `seller_id`                                             | FK users, cascade (**→ restrict**). Unique pair.       |
| `status`                                                             | `pending → approved / rejected`; `approved → revoked`. |
| `pricing_model`, `commission_rate`, `max_markup_percent`             | Terms at approval. Commission is unused (D-09).        |
| `pitch_note`, `review_note`, `reviewed_by` (set null), `reviewed_at` |                                                        |

### `partnership_events` — Proposed

History of each partnership (requested, approved with a limit, revoked, limit changed): `broker_application_id` (restrict), `actor_id`, `type`, `from_status`, `to_status`, `details` json, `created_at`.

### `shop_follows` — Existing

Primary key `(user_id, seller_id)`, cascade (personal data).

### Shared services

`ShopDirectory`, `Catalog::shop` (Existing: public shop data); `BrokerPricingService::effectiveMaxMarkup`, `allowsBrokering` (Existing); proposed `PartnershipService` extracted from `Seller\BrokerApplicationController` and `Broker\ApplicationController`. **Rule:** a supplier's partnership decision never changes anyone's role (R3.6).

---

## 5. Products, categories, attributes, variants and inventory

### `products` — Existing

| Column                                          | Type                 | Notes                                                                 |
| ----------------------------------------------- | -------------------- | --------------------------------------------------------------------- |
| `seller_id`                                     | FK users, cascade    | **→ restrict** (D-05).                                                |
| `name`, `slug` (unique), `description`          | string, string, text |                                                                       |
| `category`, `subcategory`                       | string, indexed      | Values from the fixed list in `config/catalog.php`.                   |
| `price`, `compare_at_price`                     | decimal(12,2)        |                                                                       |
| `stock_quantity`                                | int, null            | Null means stock is not tracked.                                      |
| `min_order_quantity`                            | int                  |                                                                       |
| `is_resellable`                                 | boolean              | Whether brokers may list it.                                          |
| `status`                                        | string, indexed      | `pending_review → approved / rejected`; an edit returns it to review. |
| `moderation_note`, `reviewed_by`, `reviewed_at` |                      | Latest decision only (history proposed).                              |
| `archived_at`                                   | timestamp, indexed   | Archive instead of delete.                                            |

Published means approved, not archived, and the owner may sell and is not suspended (`Product::scopePublished`). **Proposed:** `category_id` (FK `categories`, set null) alongside the string, `brand string(80)`, and a model guard that refuses deletion once anything refers to the product.

### `product_images`, `product_variants`, `product_details` — Existing

- `product_images`: `disk`, `path`, `thumbnail_path`, `position`, `is_primary`. Cascade with the product, which is never deleted once sold.
- `product_variants`: `size`, `color`, `price` (null means the product price), `stock_quantity`, `archived_at`.
- `product_details`: attribute rows `(name, value)`, unique per product, indexed for filters.

### `stock_reservations` — Existing

`order_id` (unique, cascade, **→ restrict**), `product_id`, `product_variant_id`, `quantity`, `status` (`held`, `committed`, `released`), `expires_at`. `InventoryService` locks the product or variant row before reserving or committing.

### `broker_listings` — Existing

A broker's listing of a supplier product. References `product_id` and the approving partnership, and has **no stock of its own**. Columns: `broker_id`, `seller_id`, `markup_percent`, `listing_price`, `status` (`active`, `paused`, `suspended`). Unique `(broker_id, product_id)`.

### `categories` — Proposed

| Column                | Type                    | Notes                                            |
| --------------------- | ----------------------- | ------------------------------------------------ |
| `parent_id`           | FK categories, set null |                                                  |
| `slug`                | string(60), unique      | Matches today's string values, so nothing moves. |
| `name`, `description` | string(80), text null   |                                                  |
| `position`            | smallint                |                                                  |
| `is_active`           | boolean                 |                                                  |

Seeded from `config/catalog.php`.

### `category_attributes` — Proposed

What each category asks for (the Centre's **Categories and Attributes** page): `category_id` (cascade), `name` string(60), `input` (`text`, `select`, `number`), `options` json, `is_required`, `is_filterable`, `position`. Unique `(category_id, name)`. Product values stay in `product_details`.

### `inventory_movements` — Proposed

| Column                             | Notes                                                                        |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| `product_id`, `product_variant_id` | FK, restrict.                                                                |
| `change`                           | Signed int.                                                                  |
| `balance_after`                    | int.                                                                         |
| `reason`                           | `initial`, `restock`, `adjustment`, `sale`, `reservation_release`, `return`. |
| `order_id`                         | FK orders, null, restrict.                                                   |
| `actor_id`, `note`, `created_at`   | Append-only.                                                                 |

Index `(product_id, created_at)`. Supports the Centre's **Inventory Oversight** page: stock counted once across suppliers and broker listings.

### `product_moderation_events` — Proposed

History of product reviews: `product_id` (restrict), `actor_id`, `from_status`, `to_status`, `note`, `created_at`.

### Shared services

`Catalog`, `ProductFilters`, `FeaturedProducts` (Existing: reading); `InventoryService` (Existing: availability, reserve, commit, release); `ProductImageService` (Existing); `BrokerPricingService` (Existing: listing prices and sellability). Proposed: `ProductService` (create, update, archive) and `ModerationService`, extracted from `Seller\ProductController` and `Admin\OperationsModerationController`.

---

## 6. Carts, wishlists and buyer requests

| Table               | Status   | Columns and constraints                                                                                                                                                                                                  |
| ------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `cart_items`        | Existing | `user_id` (cascade), `product_id` (cascade), `broker_listing_id` (set null), `product_variant_id`, `quantity`, `line_key`. Unique `(user_id, line_key)`. Guests use the session.                                         |
| `wishlists`         | Existing | `user_id`, `product_id` (cascade). Unique `(user_id, product_id)`.                                                                                                                                                       |
| `sourcing_requests` | Existing | Buyer requests: `buyer_id` (cascade, **→ restrict** once offers can become orders), `title`, `category`, `description`, `quantity`, `budget_min`, `budget_max`, `status` (`open → offers_received → accepted / closed`). |
| `request_offers`    | Existing | `sourcing_request_id`, `user_id`, `offerer_type` (`seller` or `broker`), `unit_price`, `delivery_estimate`, `notes`, `status` (`pending → accepted / rejected`).                                                         |

**Added for choosing and buying an offer (migration `2026_12_20_000001`):** `request_offers.selected_at`, `selection_expires_at`, `selected_slot` (unique with the request, so one choice per request), `availability_confirmed_at`, `ended_reason`; `sourcing_requests.closed_reason`; `products.visibility` (`public`, `request_only`, `public_requested`) and `products.request_offer_id`; `cart_items.request_offer_id`. `request_offers.order_id` is set in the same transaction as the order. Services: `RequestPurchaseService`, `RequestPublicationService`, `RequestWorkspaceService`.

**Earlier proposal:** `request_offers.order_id` (FK orders, null, restrict), set when an accepted offer is checked out (D-26). **Services:** `CartService` (Existing); proposed `BuyerRequestService` extracted from `SourcingRequestController`.

---

## 7. Orders and fulfilment

### `orders` — Existing, needs change

Today **one order is one product line**, paid in one payment.

| Column group | Columns                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Identity     | `order_number` (unique), `tx_ref` (unique)                                                                                                                         |
| Parties      | `buyer_id` (cascade, **→ restrict**), `seller_id` (cascade, **→ restrict**), `broker_id` (set null)                                                                |
| Item         | `product_id` (cascade, **→ restrict**), `product_variant_id` (set null), `broker_listing_id` (set null), `product_name`, `variant_label`, `quantity`, `unit_price` |
| Money split  | `gross_amount`, `platform_fee_amount`, `broker_earning_amount`, `seller_net_amount`, `currency`                                                                    |
| Status       | `status` (`OrderStatus`), `payment_status` (`PaymentStatus`), `paid_at`                                                                                            |
| Payment      | `flw_transaction_id`, `payment_link`, `cart_item_id`                                                                                                               |
| Delivery     | `shipping_address`, `shipping_city`, `shipping_phone`                                                                                                              |

Statuses: `pending_payment → processing → shipped → delivered`; `pending_payment → cancelled`; `→ needs_attention → processing`; `→ disputed`.

**Proposed sale snapshot** ([data-protection.md](data-protection.md), stage 4): `shop_name`, `buyer_name`, `base_unit_price`, `broker_markup_percent`, `platform_fee_percent`, `snapshot` json. **Proposed fulfilment columns:** `cancelled_at`, `cancel_reason string(500)`, `delivered_at`, `request_offer_id` (FK, null).

### `order_events` — Proposed

Every status change: `order_id` (restrict), `actor_id` (set null), `actor_role` string(20), `from_status`, `to_status`, `note`, `created_at`. Written by checkout, payment settlement, the supplier's update and staff actions. Index `(order_id, created_at)`.

### `checkouts` and `order_items` — Proposed, needs approval (D-11)

If one payment for a whole cart is approved:

- `checkouts`: `reference`, `buyer_id` (restrict), `gross_amount`, `currency`, `status`, `paid_at`. One payment for the cart.
- `orders` becomes one supplier's part of a checkout (`checkout_id` FK, null for old orders).
- `order_items`: `order_id` (restrict), `product_id` (restrict), `product_variant_id` (set null), `broker_listing_id` (set null), `quantity`, `unit_price`, `base_unit_price`, `line_total`, `snapshot` json. A backfill maps each existing order to one item; nothing is rewritten.

### `return_requests` — Proposed

`order_id` (restrict), `reference`, `reason`, `details`, `status` (`requested → approved / rejected`; `approved → item_received → refunded → closed`), `decided_by`, `decided_at`.

### Shared services

`CheckoutController` logic (Existing), to become a proposed `CheckoutService`; `Seller\OrderController` logic, to become a proposed `OrderService` (one step at a time, `needs_attention` recovery); `InventoryService` (Existing).

---

## 8. Payments, commissions, earnings, payouts, refunds and settlements

### Existing

- **Payment state on `orders`.** `FlutterwaveService` verifies amount, currency and reference inside a transaction with the order row locked, from both the callback and the webhook.
- **The split** (`BrokerPricingService::calculateOrderSplit`): platform charge = gross × the saved `platform_fee_percent`; broker earning = the markup only; supplier net = the rest.
- **`payouts`**: `user_id` (cascade, **→ restrict**), `amount`, `method`, `status` (`pending`, `approved`, `on_hold`), `reviewed_by`, `reviewed_at`. Requests and approvals are **paused** in code; holding works.

### `payment_attempts` — Proposed

| Column                         | Notes                                                |
| ------------------------------ | ---------------------------------------------------- |
| `order_id` (or `checkout_id`)  | FK, restrict.                                        |
| `provider`                     | `flutterwave`.                                       |
| `tx_ref`                       | Unique.                                              |
| `provider_transaction_id`      | Unique, null. Stops settling the same payment twice. |
| `amount`, `currency`, `method` |                                                      |
| `status`                       | `initiated`, `successful`, `failed`, `cancelled`.    |
| `verified_at`, `raw_response`  | Raw provider payload (json).                         |

### `ledger_entries` — Proposed

The single source of truth for who is owed what. Balances are sums, never stored totals.

| Column                                                | Notes                                                                                          |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `account_type`                                        | `supplier`, `broker`, `platform`, `customer`, `provider_clearing`.                             |
| `account_id`                                          | User ID for supplier, broker and customer; null for platform and clearing.                     |
| `order_id`, `refund_id`, `payout_id`, `settlement_id` | The source (one of them), restrict.                                                            |
| `type`                                                | `sale`, `platform_fee`, `broker_earning`, `refund`, `payout`, `adjustment`, `hold`, `release`. |
| `amount`                                              | Signed decimal(12,2).                                                                          |
| `available_at`                                        | When it may be paid out. Empty until a release rule is approved (D-15).                        |
| `created_by`, `note`, `created_at`                    | Never updated or deleted; corrections are new entries.                                         |

Index `(account_type, account_id, available_at)`. Each paid order writes balanced entries in the same transaction that settles it.

### `settlements` — Proposed

What each supplier and broker is owed per order once the order is final (delivered and past any return window): `order_id` (unique, restrict), `supplier_amount`, `broker_amount`, `platform_amount`, `status` (`pending`, `released`, `withheld`), `released_at`, `reason`. Powers the Centre's **Settlements** page.

### `payout_accounts`, `payout_items`, `refunds` — Proposed

- `payout_accounts`: `user_id` (restrict), `method` (`mobile_money`, `bank`), `account_name`, `account_number` (encrypted), `provider`, `verified_at`.
- `payout_items`: `payout_id`, `ledger_entry_id` (unique), so each entry is paid once.
- `refunds`: `order_id` (restrict), `reference`, `amount`, `reason`, `status` (`requested → approved / rejected`; `approved → processing → completed`), `responsible` (`supplier`, `broker`, `platform`), `provider_reference`, `requested_by`, `decided_by`.
- **`payouts` additions:** `reference`, `payout_account_id`, `provider_reference`, `paid_at`, `failure_reason`, and statuses `processing`, `paid`, `failed`, `rejected`.

**Commissions.** There is one platform charge, a percentage of gross. Supplier-to-broker commission fields exist but are unused (D-09). No new rate or fee is introduced without approval (D-14).

**Future:** `reconciliation_items` matching provider settlement reports to `payment_attempts` (the Centre's **Reconciliation** page).

### Shared services

`FlutterwaveService`, `BrokerPricingService` (Existing). Proposed: `LedgerService`, `SettlementService`, `PayoutService`, `RefundService`, `PaymentAttemptRecorder`.

---

## 9. Delivery and future rider integration

Today delivery is the supplier's job, recorded as the `shipped` and `delivered` statuses plus the address on the order.

### `deliveries` — Proposed

| Column                                                                        | Notes                                                                       |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `order_id`                                                                    | Unique, restrict.                                                           |
| `method`                                                                      | `supplier_rider`, `courier`, `customer_pickup` (later `aire_rider`).        |
| `courier_name`, `rider_name`, `rider_phone`                                   | Free text today.                                                            |
| `pickup_address`, `destination_address`, `destination_lat`, `destination_lng` | Copied at dispatch.                                                         |
| `instructions`, `fee`, `expected_at`                                          |                                                                             |
| `status`                                                                      | `awaiting_dispatch → on_the_way → delivered / failed`; `failed → returned`. |
| `dispatched_at`, `delivered_at`, `proof_path`, `proof_note`                   | Proof on the private disk.                                                  |

### `delivery_events` — Proposed

`delivery_id`, `type` (`status`, `incident`, `note`), `status`, `note`, `actor_id`, `created_at`.

### Future: riders

A `rider` role, `rider_profiles` (vehicle, area, verification) and `delivery_assignments`. The `deliveries.method` value and `delivery_events` leave room for it. Not proposed now (D-17). **Service:** proposed `DeliveryService`.

---

## 10. Reviews, ratings and content moderation

### `product_reviews` — Existing, needs change

`product_id` (cascade), `user_id` (cascade), `rating` 1–5, `comment`. Any signed-in account can review any published product, any number of times (D-13).

**Proposed columns:** `order_id` (FK orders, null, set null) for verified purchases, `status` (`published`, `hidden`, `removed`, default `published`), `moderation_note`. A unique `(user_id, product_id)` is added only after existing duplicates are listed for a decision; nothing is deleted automatically.

### `content_reports` — Proposed

Reports from users about products, shops, reviews, messages or buyer requests.

| Column                             | Notes                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------- |
| `reporter_id`                      | FK users, set null.                                                       |
| `reportable_type`, `reportable_id` | Morph to the reported record.                                             |
| `reason`                           | `counterfeit`, `prohibited`, `misleading`, `offensive`, `fraud`, `other`. |
| `details`                          | text, null.                                                               |
| `status`                           | `open → reviewing → actioned / dismissed`.                                |
| `assigned_to`, `resolved_at`       |                                                                           |

### `moderation_actions` — Proposed

What staff did about content: `actor_id`, `subject_type`, `subject_id`, `action` (`hide`, `restore`, `remove`, `warn`), `reason` (required), `content_report_id` (null), `created_at`. Append-only.

### `shop_reviews` — Future

Reviews of a shop, tied to a delivered order.

**Services:** proposed `ReviewService` (verified purchase, one review per product) and `ModerationService` (shared with product moderation). Powers the Centre's **Reviews and Ratings** and **Content Moderation** pages.

---

## 11. Notifications, messaging and support

| Table                       | Status                 | Notes                                                                                                                                                                                                                                                                    |
| --------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `notifications`             | Existing               | Laravel database notifications (uuid, `notifiable` morph, `data`, `read_at`). Used for supplier application updates.                                                                                                                                                     |
| `store_messages`            | Existing, needs change | Flat messages (`sender_id`, `recipient_id`, cascade; `body`; `read_at`). No threads or attachments.                                                                                                                                                                      |
| `support_cases`             | Existing, needs change | `user_id` (cascade, **→ restrict**), `order_id` (set null), `subject`, `message`, `priority`, `status` (`open ↔ investigating → resolved`), `assigned_to`. Old "Seller/Broker access request" cases no longer grant anything.                                            |
| `conversations`             | Proposed               | `type` (`customer_shop`, `broker_supplier`, `order`, `support`), `order_id` null, `subject`, `last_message_at`.                                                                                                                                                          |
| `conversation_participants` | Proposed               | `conversation_id`, `user_id`, `last_read_at`; unique pair.                                                                                                                                                                                                               |
| `messages`                  | Proposed               | `conversation_id`, `sender_id` (set null), `body`, `attachments` json (private paths), `status` (`visible`, `hidden`), `created_at`. Old `store_messages` copied in, not deleted.                                                                                        |
| `support_case_replies`      | Proposed               | `support_case_id`, `author_id`, `body`, `is_internal` (staff-only note), `created_at`.                                                                                                                                                                                   |
| `disputes`                  | Proposed               | `order_id` (restrict), `reference`, `opened_by`, `category`, `description`, `priority`, `status` (`awaiting_review`, `awaiting_customer`, `awaiting_supplier`, `escalated`, `resolved`), `assigned_to`, `due_at`, `resolution`, `decided_by`, `decided_at`, `refund_id`. |
| `dispute_evidence`          | Proposed               | `dispute_id`, `uploaded_by`, `disk`, `path`, `mime`, `note`. Private disk.                                                                                                                                                                                               |
| `notification_preferences`  | Proposed               | `user_id`, `topic`, `channel` (`in_app`, `email`, `sms`), `enabled`; unique `(user_id, topic, channel)`. Email and SMS stay off until approved.                                                                                                                          |

**Services:** Laravel notifications (Existing: `SupplierApplicationUpdated`). Proposed: `MessagingService`, `SupportService`, `DisputeService`, `AnnouncementService`.

---

## 12. Campaigns, promotions and featured listings

| Table                 | Status   | Notes                                                                                                                                                                                |
| --------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `campaigns`           | Existing | Supplier deals: `seller_id` (cascade, **→ restrict** once campaigns affect prices), `title`, `occasion`, `description`, `starts_on`, `ends_on`, `status` (moderated), review fields. |
| `campaign_product`    | Existing | Products in a campaign.                                                                                                                                                              |
| `banners`             | Proposed | `title`, `subtitle`, `image_path`, `link_url`, `placement`, `position`, `starts_at`, `ends_at`, `is_active`, `created_by`. Replaces the static files in `resources/js/data/home`.    |
| `featured_placements` | Proposed | `placement`, `featurable` morph (product or shop), `position`, `starts_at`, `ends_at`, `created_by`. Chosen by staff only (D-19).                                                    |
| `announcements`       | Proposed | `title`, `body`, `audience` (`all`, `customers`, `suppliers`, `brokers`), `publish_at`, `status`, `created_by`. Delivered as in-app notifications.                                   |

**Future:** promotion codes (`promotion_codes`, `promotion_redemptions`), with who pays for the discount recorded on the order snapshot; broker share links. Both need pricing approval. **Services:** campaign logic in `Seller\CampaignController` and `OperationsModerationController` (Existing); proposed `ContentService`.

---

## 13. Analytics, platform settings and audit logs

### `platform_settings` — Existing

| Key                    | Used for                                    | Status                                |
| ---------------------- | ------------------------------------------- | ------------------------------------- |
| `platform_fee_percent` | Platform charge on every paid order         | Active. Code default 5% (D-14).       |
| `broker_markup_cap`    | Highest markup any broker may add           | Active. Code default 20% (D-14).      |
| `payout_schedule`      | Text shown to suppliers and brokers         | Display only (D-15).                  |
| `support_email`        | Contact address                             | Default `support@shopmate.ug` (D-20). |
| Document rules         | Required, optional or off per document type | Active.                               |

### `admin_actions` — Existing (Super Admin Centre)

| Column           | Type               | Notes                                                                                               |
| ---------------- | ------------------ | --------------------------------------------------------------------------------------------------- |
| `actor_id`       | FK users, set null | Null when the change was made from the console.                                                     |
| `target_user_id` | FK users, set null |                                                                                                     |
| `action`         | string(60)         | `selling_on`, `selling_off`, `broker_on`, `broker_off`, `role_changed`, `suspended`, `unsuspended`. |
| `details`        | json               | For example `{ "application": "APP-…", "via": "console" }`.                                         |
| `created_at`     | timestamp, indexed | No `updated_at`. Never edited.                                                                      |

**Proposed, instead of a second audit table:** extend `admin_actions` into the platform audit log with nullable `subject_type`, `subject_id` (morph, indexed), `reason string(1000)` and `ip_address string(45)`. Every consequential staff action (application decisions, moderation, payouts, refunds, settings changes, closures) is recorded here; the per-module history tables keep the detail. Shown on the Centre's **Audit Logs** page.

### `daily_metrics` — Proposed

Pre-computed daily figures for the Centre's **Analytics** page, so it does not scan orders on each visit: `date`, `metric` string(60), `dimension` string(60) null (for example a category), `value` decimal(14,2); unique `(date, metric, dimension)`. Filled by a scheduled job from the source tables and always rebuildable. Until then analytics read the source tables directly (`SalesTrend`, Existing).

**Services:** `PlatformSetting::getValue` (Existing); `SalesTrend` (Existing); `AdminPeople` (Existing: people list and activity log). Proposed: `AuditLog::record()` (extending `AdminAction::record`), `TaskQueueService` (one list of everything waiting, read from the source tables, with no tasks table), `MetricsService`.
