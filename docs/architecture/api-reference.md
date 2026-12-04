# API reference

Status: revised 4 December 2026. See [README.md](README.md) for the labels.

Aire has no JSON API today. All 111 routes (`php artisan route:list --except-vendor`) are Inertia web routes that use the session and return a page or a redirect. This document lists:

1. the shared conventions every proposed JSON endpoint follows;
2. the **existing** web routes, by module;
3. the **proposed** versioned JSON endpoints, by module. Full request and response contracts for representative endpoints are in [openapi.yaml](openapi.yaml).

## Shared conventions (proposed JSON API)

| Topic          | Convention                                                                                                                                                                                                                                                                             |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base path      | `/api/v1`. Breaking changes get `/api/v2`; old versions stay until clients move.                                                                                                                                                                                                       |
| Authentication | Same-site browser calls use the session cookie with CSRF. Mobile and third-party clients use bearer tokens, which need Laravel Sanctum, a new dependency awaiting approval (D-23).                                                                                                     |
| Authorization  | The same middleware (`role`, `capability`, `SignOutSuspendedUsers`), `BusinessAccess` and the proposed policies as the web routes. A JSON endpoint never has its own copy of a rule.                                                                                                   |
| Shared code    | Each endpoint calls the same service as its web route (for example `BusinessRoleService::restoreSelling`, `SupplierApplicationService::approve`). Controllers only validate, authorize, call and shape.                                                                                |
| Validation     | Form Request classes, shared with web routes where the input is the same.                                                                                                                                                                                                              |
| Responses      | `{ "data": … }` for one record; `{ "data": [ … ], "meta": { … }, "links": { … } }` for lists, built with API Resources. Money is a two-decimal string plus `currency`.                                                                                                                 |
| Pagination     | `?page=` and `?per_page=` (default 20, maximum 100). Fast-changing feeds (messages, notifications, audit log) use `?cursor=`.                                                                                                                                                          |
| Filtering      | `?filter[status]=…`, `?filter[q]=…`, `?sort=-created_at`. Only listed fields can be filtered or sorted.                                                                                                                                                                                |
| Errors         | `401` not signed in; `403` not allowed; `404` not found or not yours; `409` the record is in the wrong state; `422` validation, with `{ "message", "errors": { field: [..] } }`; `429` rate limited. Business-rule refusals are `422` carrying the plain reason from `BusinessAccess`. |
| Idempotency    | Money-moving `POST` endpoints accept an `Idempotency-Key` header, so a retry never acts twice.                                                                                                                                                                                         |
| Rate limits    | Reuse `phone-code` and `phone-verify`; add `api` (60 a minute per user).                                                                                                                                                                                                               |
| Dates          | ISO 8601 in UTC; shown in Africa/Kampala time.                                                                                                                                                                                                                                         |
| IDs            | Numeric `id` plus a human `reference` where one exists.                                                                                                                                                                                                                                |

## Existing web routes, by module

### 1. Authentication, users, roles — Existing

| Method and route                                                            | Purpose                                                                                                                                   | Who             |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `GET login`, `POST login`, `POST logout`, `GET register`, `POST register`   | Email sign-in and registration (Fortify). Registration always creates a customer.                                                         | Guests          |
| `GET signup`                                                                | The "Create account" side of the sign-in page                                                                                             | Guests          |
| `POST auth/phone/code`, `auth/phone/login`, `auth/phone/register`           | SMS sign-in; 404 unless `PHONE_SIGN_IN` is on                                                                                             | Guests          |
| `GET auth/google/redirect`, `auth/google/callback`                          | Google sign-in                                                                                                                            | Guests          |
| Fortify password reset, email verification, two-factor and passkey routes   | Account security                                                                                                                          | Guests or users |
| `GET settings/profile`, `PATCH settings/profile`, `DELETE settings/profile` | Profile. Delete is a hard delete today and removes order history (D-05).                                                                  | Users           |
| `GET settings/security`, `PUT settings/password`                            | Password and two-factor                                                                                                                   | Users           |
| `PATCH location`; `GET dashboard`                                           | Delivery location; send each role to its workspace                                                                                        | Users           |
| `POST admin/users/{user}/selling`                                           | `enabled: false` turns selling off; `enabled: true` gives it back **only** after an approved supplier application (`BusinessRoleService`) | Superadmin      |
| `POST admin/users/{user}/broker`                                            | `enabled: false` turns broker access off; `enabled: true` is always refused (`adminBrokerGrantBlock`)                                     | Superadmin      |
| `POST admin/users/{user}/role`                                              | Customer ↔ operations, support or finance; never converts suppliers or brokers                                                            | Superadmin      |
| `POST admin/users/{user}/suspend`                                           | Suspend with a reason, or lift                                                                                                            | Superadmin      |

Console: `shopmate:assign-role {email} {role}` follows the same service and rules; `shopmate:audit-roles` lists conflicts; `shopmate:create-admin` and `shopmate:secure-default-accounts` manage the superadmin.

### 2–3. Onboarding, verification and documents — Existing

| Method and route                                                           | Purpose                                    | Who                    |
| -------------------------------------------------------------------------- | ------------------------------------------ | ---------------------- |
| `GET sell`                                                                 | Supplier application (three steps)         | Signed in              |
| `POST sell/application/steps/{1,2,3}`                                      | Save one step                              | Applicant              |
| `POST sell/application/submit`, `POST sell/application/restart`            | Submit; start again after a rejection      | Applicant              |
| `POST sell/application/documents`, `GET/DELETE …/documents/{id}`           | Upload, open, remove a private document    | Applicant              |
| `GET become-broker`                                                        | Broker request page (opens a support case) | Anyone                 |
| `GET admin/supplier-applications/{id}`                                     | Review screen                              | Operations, superadmin |
| `GET admin/supplier-applications/{id}/documents/{doc}`                     | Open a document                            | Operations, superadmin |
| `POST admin/supplier-applications/{id}/approve / reject / request-changes` | Decide                                     | Operations, superadmin |
| `PATCH admin/settings/documents`                                           | Required documents                         | Superadmin             |

### 4–5. Shops, partnerships, catalogue — Existing

| Method and route                                                                                                                             | Purpose                          | Who                          |
| -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ---------------------------- |
| `GET /`, `products`, `products/{slug}`, `product/{id}`, `category/{slug}`, `categories`, `category`, `recently-viewed`, `search/suggestions` | Storefront                       | Anyone                       |
| `GET suppliers`, `suppliers/{id}`; `POST shops/{id}/follow`                                                                                  | Shop directory, following        | Anyone; follow needs sign-in |
| `GET seller/dashboard`, `seller/products`, `seller/products/create`, `…/{id}/edit`                                                           | Supplier Centre                  | Supplier                     |
| `POST seller/products`, `PATCH seller/products/{id}`, `POST …/archive / restore`                                                             | Manage products                  | Supplier (own)               |
| `PATCH seller/store-settings`, `POST seller/store-logo`, `PATCH seller/broker-settings`                                                      | Shop and partnership settings    | Supplier                     |
| `POST seller/brokers/{application}/approve / reject / revoke`                                                                                | Decide partnerships              | Supplier (own)               |
| `POST broker/applications`                                                                                                                   | Ask a supplier for a partnership | Approved broker              |
| `GET broker/dashboard`; `POST broker/listings`; `PATCH broker/listings/{id}`                                                                 | Broker Centre and listings       | Broker                       |
| `GET admin/operations`, `admin/operations/moderation`                                                                                        | Operations workspace and queue   | Operations, superadmin       |
| `POST admin/operations/products/{id}/approve / reject` (and duplicate `dashboard/…` routes)                                                  | Product moderation               | Operations, superadmin       |
| `POST admin/operations/campaigns/{id}/approve / reject`                                                                                      | Campaign moderation              | Operations, superadmin       |

### 6. Carts, wishlists, buyer requests — Existing

| Method and route                                                        | Purpose        | Who                           |
| ----------------------------------------------------------------------- | -------------- | ----------------------------- |
| `GET cart`, `POST cart`, `PATCH cart/{id}`, `DELETE cart/{id}`          | Cart           | Anyone (session for guests)   |
| `GET wishlist`, `POST wishlist/toggle`, `DELETE wishlist/{id}`          | Wishlist       | Signed in                     |
| `GET requests`, `requests/{id}`, `requests/new`; `POST requests`        | Buyer requests | Anyone; posting needs sign-in |
| `POST requests/{id}/offers`, `POST requests/{id}/offers/{offer}/accept` | Offers         | Signed in                     |

### 7–8. Orders and payments — Existing

| Method and route                                              | Purpose                                                    | Who                 |
| ------------------------------------------------------------- | ---------------------------------------------------------- | ------------------- |
| `GET cart/checkout`; `POST orders/checkout`                   | Create one order, reserve stock, start Flutterwave payment | Signed in           |
| `GET payments/flutterwave/callback`                           | Return from Flutterwave; verifies before marking paid      | Signed in           |
| `POST webhooks/flutterwave`                                   | Provider webhook; checks the secret hash, then verifies    | Flutterwave         |
| `GET orders`                                                  | Customer order history                                     | Signed in           |
| `PATCH seller/orders/{id}`                                    | Move an order to its next status                           | Supplier (own)      |
| `POST payouts`                                                | Request a payout (paused: always refuses)                  | Supplier, broker    |
| `GET admin/finance`; `POST admin/payouts/{id}/approve / hold` | Finance workspace; approve paused, hold works              | Finance, superadmin |

### 10–12. Reviews, communication, campaigns — Existing

| Method and route                                                  | Purpose                          | Who                          |
| ----------------------------------------------------------------- | -------------------------------- | ---------------------------- |
| `POST products/{id}/reviews`                                      | Review a product                 | Signed in                    |
| `POST messages`                                                   | Send a message                   | Signed in                    |
| `GET notifications`, `POST notifications/read`                    | In-app notifications             | Signed in                    |
| `POST support-cases`                                              | Open a support case              | Signed in                    |
| `GET admin/support`, `PATCH admin/support-cases/{id}`             | Support workspace; change status | Support, superadmin          |
| `GET help`                                                        | Help centre                      | Anyone                       |
| `GET deals/{campaign}`; `GET/POST/PATCH/DELETE seller/campaigns…` | Campaigns                        | Anyone; supplier manages own |

### 13. Administration — Existing

| Method and route       | Purpose                                                                                                                                                                                          | Who        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| `GET admin/dashboard`  | **Super Admin Centre** (36 pages; `?section=` selects one). Live data: overview, orders, users and access, verification, products, payouts, fees, support, administrators, audit logs, settings. | Superadmin |
| `PATCH admin/settings` | Platform fee, markup cap, payout schedule text, support email                                                                                                                                    | Superadmin |

## Proposed JSON endpoints, by module

Every endpoint below is **Proposed**. "Service" names the shared code it calls; † marks a service that does not exist yet.

### 1. Authentication, users, roles and permissions

| Method and route                                            | Purpose                                                                                    | Roles                       | Service                                | Errors                         |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------- | -------------------------------------- | ------------------------------ |
| `GET /me`                                                   | Account, role, business role, suspension, unread counts                                    | Signed in                   | `User`                                 | 401                            |
| `PATCH /me`                                                 | Update name, email, phone                                                                  | Signed in                   | Fortify `UpdateUserProfileInformation` | 422 duplicate email or phone   |
| `DELETE /me`                                                | Delete an account with no history, otherwise close it                                      | Signed in                   | `AccountClosureService` †              | 422 with the reason            |
| `GET/POST /me/addresses`, `PATCH/DELETE /me/addresses/{id}` | Saved addresses                                                                            | Signed in (own)             | `AddressService` †                     | 404, 422                       |
| `GET /admin/users`                                          | Search accounts; each row carries `sellingBlock`, `brokerBlock`, `staffBlock`, `conflicts` | Superadmin; operations read | `AdminPeople`                          | 403                            |
| `POST /admin/users/{id}/selling`                            | Give selling back or turn it off                                                           | Superadmin                  | `BusinessRoleService`                  | 422 with `sellingRestoreBlock` |
| `POST /admin/users/{id}/broker`                             | Turn broker access off (on is refused)                                                     | Superadmin                  | `BusinessRoleService`                  | 422                            |
| `POST /admin/users/{id}/role`                               | Customer ↔ staff                                                                           | Superadmin                  | `BusinessRoleService::changeStaffRole` | 422 with `staffRoleBlock`      |
| `POST /admin/users/{id}/suspension`, `DELETE …`             | Suspend with reason; lift                                                                  | Superadmin                  | `UserAccessController` logic           | 422                            |
| `POST /admin/users/{id}/closure`                            | Close and anonymise an account with history                                                | Superadmin                  | `AccountClosureService` †              | 409 already closed             |

### 2. Supplier and broker onboarding

| Method and route                                                   | Purpose                                                      | Roles                  | Service                                                        |
| ------------------------------------------------------------------ | ------------------------------------------------------------ | ---------------------- | -------------------------------------------------------------- |
| `GET /applications/current?kind=supplier/broker`                   | The applicant's open application, and why they may not apply | Signed in              | `SupplierApplicationService::open`, `BusinessAccess`           |
| `POST /applications`                                               | Start an application                                         | Signed in              | `…::start`; 422 with the `BusinessAccess` reason               |
| `PUT /applications/{id}/steps/{step}`                              | Save one step                                                | Applicant              | `…::saveStep`                                                  |
| `POST /applications/{id}/submit`                                   | Submit with terms accepted                                   | Applicant              | `…::submit`; 422 lists missing items                           |
| `GET /admin/applications`                                          | Review queue (`kind`, `status`, `q`)                         | Operations, superadmin | Query, oldest submitted first                                  |
| `GET /admin/applications/{id}`                                     | Answers, documents, history                                  | Operations, superadmin | `SupplierApplicationView`                                      |
| `POST /admin/applications/{id}/approve / reject / request-changes` | Decide; reason required for reject and changes               | Operations, superadmin | `…::approve`, `reject`, `requestChanges`; 409 if not submitted |

### 3. Verification and documents

| Method and route                                      | Purpose                             | Roles                             | Service                   |
| ----------------------------------------------------- | ----------------------------------- | --------------------------------- | ------------------------- |
| `POST /applications/{id}/documents`, `DELETE …/{doc}` | Upload or remove a private document | Applicant                         | `SupplierDocumentStore`   |
| `GET /applications/{id}/documents/{doc}`              | Stream a document                   | Applicant; operations, superadmin | `SupplierDocumentStore`   |
| `POST /admin/documents/{doc}/reviews`                 | Record a document check             | Operations, superadmin            | `DocumentReviewService` † |
| `GET/PATCH /admin/settings/documents`                 | Required, optional or off per type  | Superadmin                        | `SupplierDocuments`       |

### 4. Shops and partnerships

| Method and route                                             | Purpose                           | Roles                  | Service                                        |
| ------------------------------------------------------------ | --------------------------------- | ---------------------- | ---------------------------------------------- |
| `GET /shops`, `GET /shops/{id}`                              | Public shop directory and profile | Anyone                 | `ShopDirectory`, `Catalog::shop`               |
| `POST /shops/{id}/follow`, `DELETE /shops/{id}/follow`       | Follow                            | Signed in              | Existing logic                                 |
| `PATCH /supplier/shop`                                       | Shop and partnership settings     | Supplier               | Store and broker settings logic                |
| `GET /supplier/partnerships`                                 | Requests and partners             | Supplier               | `PartnershipService` †                         |
| `POST /supplier/partnerships/{id}/approve / reject / revoke` | Decide                            | Supplier (own)         | `PartnershipService` †; 409 wrong state        |
| `GET /broker/suppliers`; `POST /broker/partnerships`         | Find suppliers; ask one           | Broker                 | `PartnershipService` †; 422 `partnershipBlock` |
| `GET /admin/partnerships`                                    | Oversight                         | Operations, superadmin | Query                                          |

### 5. Products, categories, attributes, variants, inventory

| Method and route                                                             | Purpose                                            | Roles                  | Service                                             |
| ---------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------- | --------------------------------------------------- |
| `GET /products`, `GET /products/{slug}`                                      | Search and detail (listing price with `?listing=`) | Anyone                 | `Catalog`, `ProductFilters`, `BrokerPricingService` |
| `GET /categories`                                                            | Category tree with attributes                      | Anyone                 | `Catalog::categoryGroups`, later `categories`       |
| `GET/POST /supplier/products`, `PATCH /{id}`, `POST /{id}/archive / restore` | Supplier catalogue                                 | Supplier (own)         | `ProductService` †                                  |
| `POST /supplier/products/{id}/images`, `DELETE …/{image}`                    | Images                                             | Supplier (own)         | `ProductImageService`                               |
| `POST /supplier/products/{id}/stock`                                         | Adjust stock with a reason                         | Supplier (own)         | `InventoryService` + `inventory_movements`          |
| `GET/POST /broker/listings`, `PATCH /{id}`                                   | Broker listings                                    | Broker (own)           | `BrokerPricingService`                              |
| `GET /admin/moderation`; `POST /admin/products/{id}/approve / reject`        | Moderation                                         | Operations, superadmin | `ModerationService` †                               |
| `GET/POST/PATCH /admin/categories`, `…/attributes`                           | Manage categories and attributes                   | Operations, superadmin | `CategoryService` †                                 |
| `GET /admin/inventory`                                                       | Stock across suppliers, counted once               | Operations, superadmin | `InventoryService`                                  |

### 6. Carts, wishlists, buyer requests

| Method and route                                                                                | Purpose        | Roles                     | Service                 |
| ----------------------------------------------------------------------------------------------- | -------------- | ------------------------- | ----------------------- |
| `GET /cart`, `POST /cart/items`, `PATCH/DELETE /cart/items/{id}`                                | Cart           | Anyone (session or token) | `CartService`           |
| `GET /wishlist`, `POST/DELETE /wishlist/{productId}`                                            | Wishlist       | Signed in                 | Existing logic          |
| `GET/POST /requests`, `POST /requests/{id}/offers`, `POST /requests/{id}/offers/{offer}/accept` | Buyer requests | As today                  | `BuyerRequestService` † |

### 7. Orders and fulfilment

| Method and route                                      | Purpose                                              | Roles          | Service                                |
| ----------------------------------------------------- | ---------------------------------------------------- | -------------- | -------------------------------------- |
| `POST /checkout`                                      | Create the order, hold stock, return a payment link  | Signed in      | `CheckoutService` †; `Idempotency-Key` |
| `GET /orders`, `GET /orders/{reference}`              | The customer's orders with history                   | Customer (own) | Query + `order_events`                 |
| `POST /orders/{reference}/cancel`                     | Cancel before dispatch, with a reason                | Customer (own) | `OrderService` †; 409 after dispatch   |
| `GET /supplier/orders`, `PATCH /supplier/orders/{id}` | Orders to fulfil; next status                        | Supplier (own) | `OrderService` †                       |
| `GET /broker/orders`                                  | Orders sold through the broker, no customer contact  | Broker (own)   | Query                                  |
| `POST /orders/{reference}/returns`                    | Ask for a return                                     | Customer (own) | `ReturnService` †                      |
| `GET /admin/orders`, `GET /admin/orders/{id}`         | All orders (`status`, `payment_status`, `late`, `q`) | Staff (matrix) | Query                                  |

### 8. Payments, earnings, payouts, refunds, settlements

| Method and route                                                                                     | Purpose                                       | Roles                                     | Service                                                |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------- | ------------------------------------------------------ |
| `POST /webhooks/flutterwave`                                                                         | Existing webhook, unchanged                   | Provider                                  | `FlutterwaveService`                                   |
| `GET /me/earnings`                                                                                   | Pending, available and paid balances, entries | Supplier, broker (own)                    | `LedgerService` †                                      |
| `GET/POST /me/payout-accounts`                                                                       | Where to be paid                              | Supplier, broker (own)                    | `PayoutAccountService` †                               |
| `POST /me/payouts`                                                                                   | Request a payout of available balance         | Supplier, broker                          | `PayoutService` †; 422 while paused or above available |
| `GET /admin/payouts`, `POST /admin/payouts/{id}/approve / hold / reject`                             | Review payouts                                | Finance, superadmin                       | `PayoutService` †                                      |
| `GET /admin/refunds`, `POST /admin/orders/{id}/refunds`, `POST /admin/refunds/{id}/approve / reject` | Refunds                                       | Finance, superadmin (support may request) | `RefundService` †                                      |
| `GET /admin/settlements`, `GET /admin/ledger`, `GET /admin/payments`                                 | Settlements, ledger, payment attempts         | Finance, superadmin                       | `SettlementService` †, `LedgerService` †               |

### 9. Delivery

| Method and route                     | Purpose                                        | Roles                           | Service             |
| ------------------------------------ | ---------------------------------------------- | ------------------------------- | ------------------- |
| `PUT /supplier/orders/{id}/delivery` | Method, rider or courier, expected time, proof | Supplier (own)                  | `DeliveryService` † |
| `GET /orders/{reference}/delivery`   | Tracking for the customer                      | Customer (own)                  | `DeliveryService` † |
| `GET /admin/deliveries`              | Late and failed deliveries                     | Operations, support, superadmin | Query               |

### 10. Reviews, ratings, content moderation

| Method and route                                            | Purpose                                   | Roles                           | Service               |
| ----------------------------------------------------------- | ----------------------------------------- | ------------------------------- | --------------------- |
| `GET /products/{id}/reviews`, `POST /products/{id}/reviews` | Reviews; one per account; verified marked | Anyone reads; signed in posts   | `ReviewService` †     |
| `POST /reports`                                             | Report a product, shop, review or message | Signed in                       | `ModerationService` † |
| `GET /admin/reports`, `POST /admin/reports/{id}/action`     | Review reports; hide, restore, remove     | Operations, support, superadmin | `ModerationService` † |

### 11. Notifications, messaging, support

| Method and route                                                                     | Purpose                  | Roles                             | Service              |
| ------------------------------------------------------------------------------------ | ------------------------ | --------------------------------- | -------------------- |
| `GET /conversations`, `POST /conversations`, `GET/POST /conversations/{id}/messages` | Threads                  | Participants                      | `MessagingService` † |
| `GET /notifications`, `POST /notifications/read`                                     | In-app notifications     | Signed in                         | Existing logic       |
| `GET/POST /support-cases`                                                            | Own cases                | Signed in                         | Existing logic       |
| `GET /admin/support-cases`, `PATCH /admin/support-cases/{id}`, `POST …/replies`      | Work cases               | Support, superadmin               | `SupportService` †   |
| `POST /orders/{reference}/disputes`, `POST /disputes/{id}/evidence`                  | Open a dispute; evidence | Customer or supplier on the order | `DisputeService` †   |
| `GET /admin/disputes`, `POST /admin/disputes/{id}/decide`                            | Decide                   | Support, superadmin               | `DisputeService` †   |

### 12. Campaigns, promotions, featured listings

| Method and route                                   | Purpose             | Roles                  | Service                     |
| -------------------------------------------------- | ------------------- | ---------------------- | --------------------------- |
| `GET /deals`, `GET /deals/{id}`                    | Running campaigns   | Anyone                 | `Catalog::runningCampaigns` |
| `GET/POST/PATCH/DELETE /supplier/campaigns`        | Supplier campaigns  | Supplier (own)         | Existing logic              |
| `GET/POST/PATCH /admin/banners`, `/admin/featured` | Homepage content    | Operations, superadmin | `ContentService` †          |
| `POST /admin/announcements`                        | In-app announcement | Superadmin             | `AnnouncementService` †     |

### 13. Analytics, settings, audit logs

| Method and route                         | Purpose                                     | Roles                   | Service                  |
| ---------------------------------------- | ------------------------------------------- | ----------------------- | ------------------------ |
| `GET /admin/tasks`                       | One list of everything waiting for the role | Staff, filtered by role | `TaskQueueService` †     |
| `GET /admin/overview`                    | Counts and totals                           | Staff                   | `MetricsService` †       |
| `GET /admin/analytics?from=&to=&metric=` | Daily figures                               | Superadmin              | `MetricsService` †       |
| `GET/PATCH /admin/settings`              | Platform settings                           | Superadmin              | `PlatformSetting`        |
| `GET /admin/audit-log`                   | Audit trail (`actor`, `action`, `subject`)  | Superadmin              | Query on `admin_actions` |
