# Integration guide: consuming the shared backend

Status: revised 5 December 2026. See [README.md](README.md) for the labels.

**Built since:** batches A to K and the Admin Centre now exist on `frontend/ciscocherop` (draft pull request #5). See [implementation-status.md](implementation-status.md) for what is built; this document remains the design record.

Aire has **one backend** for every part of the product: the marketplace and checkout, the Supplier Centre, the Broker Centre, the Operations, Support and Finance workspaces, the Super Admin Centre, console commands and scheduled jobs, and a future mobile app or partner API. This guide shows how each of them reads and changes data through the same database, models, services and contracts, so nobody writes a second, conflicting version of a rule.

## 1. The rules every developer follows

1. **A business rule lives once, in a backend service or support class.** Controllers, pages, commands and jobs call it. A page may hide a button the rule forbids, but the server always checks again.
2. **Never write role fields directly.** `users.role`, `can_sell` and `can_broker` change only through `BusinessRoleService` (or `SupplierApplicationService::approve`), which applies `BusinessAccess`.
3. **Never delete history.** Orders, payouts, reservations, audit entries and anything they point at are protected by `RecordRetention`. Archive products; close accounts (batch A); correct money with new entries (batch G).
4. **Money comes from the split, and is read from the order.** Prices, fees and earnings are calculated by `BrokerPricingService` at checkout and stored on the order. Screens show the stored values; they never recalculate a past sale.
5. **Statuses are enums.** Use `app/Enums` and the service that owns the transition. Never hard-code a status string or skip a step.
6. **Consequential actions are recorded.** Staff decisions go to `admin_actions` (through `AuditLog::record` once batch B exists); order changes go to `order_events` (batch B).
7. **Each role sees only what it may.** Use the route middleware and the ownership rules in [permissions-matrix.md](permissions-matrix.md). Keep personal data out of props a role should not see (brokers never see customer contact details).
8. **Schema changes go through review.** New tables and columns are proposed in these documents, approved, and added as additive, re-runnable migrations that pass on SQLite and MariaDB 11.4.

## 2. Layers

```text
Interfaces      Marketplace · Supplier Centre · Broker Centre · Staff workspaces · Super Admin Centre · Console/jobs · (future) /api/v1
                        │ Inertia props / JSON resources / command output
Controllers     validate (Form Requests) · authorize (middleware, policies) · call a service · shape the response
                        │
Services        BusinessRoleService · SupplierApplicationService · RecordRetention · BrokerPricingService · InventoryService · …
Rules           BusinessAccess · SupplierApplicationRules · SupplierDocuments · Catalog/ProductFilters (read rules)
                        │
Models          Eloquent models with enums and casts; protected models refuse deletes (ProtectsHistory, ProtectedBuilder)
                        │
Database        SQLite (local, CI) · MariaDB 11.4 (production, CI)
```

A controller never contains a rule that another interface needs. If two controllers would need the same check, it belongs in a service.

## 3. Registry: where each domain lives

**Existing** is built now. **Batch X** is specified in [migration-batches.md](migration-batches.md) and [batches-a-b-c-specification.md](batches-a-b-c-specification.md) but not built.

| Domain                   | Models                                                                           | Change through                                                                          | Read through                                                                                                    | Status                           |
| ------------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Accounts and roles       | `User`                                                                           | `BusinessRoleService`; `UserAccessController` (suspension)                              | `User::businessRole()`, `canSell()`, `canBroker()`, `isStaff()`, `isSuspended()`; `BusinessAccess::conflicts()` | Existing                         |
| Account deletion         | `User` and every protected model                                                 | `RecordRetention::deleteAccount()`                                                      | `RecordRetention::accountDeletionBlock()`                                                                       | Existing                         |
| Account closure          | `User`                                                                           | `AccountClosureService::close()`                                                        | `User::isClosed()`, `closureBlock()`                                                                            | Batch A                          |
| Supplier onboarding      | `SupplierApplication`, `…Document`, `…Event`                                     | `SupplierApplicationService`, `SupplierDocumentStore`                                   | `SupplierApplicationView`, `SupplierApplicationRules`, `SupplierDocuments`                                      | Existing                         |
| Broker onboarding        | same tables, `kind = broker`; `BrokerProfile`                                    | `BrokerOnboardingService` (separate process, shared infrastructure)                     | —                                                                                                               | Batch D                          |
| Broker grant (temporary) | `User`                                                                           | `shopmate:assign-role {email} broker` → `BusinessRoleService::grantBrokerFromConsole()` | `BusinessAccess::brokerApprovalBlock()`                                                                         | Existing                         |
| Shops                    | `SellerProfile`, `ShopFollow`                                                    | Supplier Centre store settings                                                          | `ShopDirectory`, `Catalog::shop()`                                                                              | Existing                         |
| Partnerships             | `BrokerApplication` (= partnership), `BrokerListing`                             | Partnership controllers (to become `PartnershipService`, batch E)                       | `BusinessAccess::partnershipBlock()`                                                                            | Existing                         |
| Products and stock       | `Product`, `ProductVariant`, `ProductImage`, `ProductDetail`, `StockReservation` | Supplier product controller; `InventoryService`; `ProductImageService`                  | `Catalog`, `ProductFilters`, `Product::published()`, `InventoryService::available()`                            | Existing                         |
| Prices and the split     | —                                                                                | —                                                                                       | `BrokerPricingService::unitPrice()`, `calculateOrderSplit()`                                                    | Existing                         |
| Cart and wishlist        | `CartItem`, `Wishlist`                                                           | `CartService`                                                                           | `CartService`                                                                                                   | Existing                         |
| Orders                   | `Order`                                                                          | `CheckoutController`; `Seller\OrderController` (to become `OrderService`)               | Order columns; `order_events` (batch B)                                                                         | Existing; snapshots A; history B |
| Payments                 | `Order` payment fields                                                           | `FlutterwaveService` via `FlutterwaveController` (no changes without approval)          | `Order::payment_status`                                                                                         | Existing                         |
| Payouts                  | `Payout`                                                                         | Payout controllers (requests and approvals paused)                                      | —                                                                                                               | Existing; ledger G               |
| Support and messages     | `SupportCase`, `StoreMessage`                                                    | Support controllers                                                                     | —                                                                                                               | Existing; threads H              |
| Reviews                  | `ProductReview`                                                                  | `ProductReviewController`                                                               | `Catalog`                                                                                                       | Existing; verified I             |
| Campaigns                | `Campaign`                                                                       | Supplier campaign controller; moderation controller                                     | `Catalog::runningCampaigns()`                                                                                   | Existing                         |
| Settings                 | `PlatformSetting`                                                                | Superadmin settings routes                                                              | `PlatformSetting::getValue()`                                                                                   | Existing                         |
| Audit                    | `AdminAction`                                                                    | `AdminAction::record()`; `AuditLog::record()` (batch B)                                 | `AdminPeople` activity; Audit Logs page                                                                         | Existing; extended B             |
| Notifications            | Laravel `notifications`                                                          | Notification classes (`SupplierApplicationUpdated`)                                     | `NotificationController`                                                                                        | Existing                         |

## 4. Reading data correctly

| You need                                | Do                                                                                   | Not                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Products a shopper may see or buy       | `Catalog::products()` or `Product::query()->published()`                             | `where('status', 'approved')`; that misses archiving, suspension and selling-off. |
| Whether someone is a supplier or broker | `$user->canSell()`, `$user->canBroker()`, `$user->businessRole()`                    | Reading `can_sell` or `can_broker` directly.                                      |
| Why an action is not allowed            | The `…Block()` method in `BusinessAccess` or `RecordRetention`, shown as the message | Writing your own wording of the rule.                                             |
| A listing's price                       | `BrokerPricingService::unitPrice()`                                                  | Adding the markup in a page.                                                      |
| What an order cost and who earned what  | The order's stored amounts (and, from batch A, its snapshot columns)                 | Recalculating from today's product price or settings.                             |
| An order's history                      | `order_events` (batch B)                                                             | Inferring it from `updated_at`.                                                   |
| Platform settings                       | `PlatformSetting::getValue($key, config default)`                                    | Hard-coding a rate.                                                               |

## 5. Changing data correctly

| You want to                                                             | Call                                                                                    | You get on refusal                                     |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Approve, reject or request changes on an application                    | `SupplierApplicationService::approve / reject / requestChanges`                         | `ValidationException` with the reason (422)            |
| Turn selling or broker access off, restore selling, change a staff role | `BusinessRoleService`                                                                   | `ValidationException` with the `BusinessAccess` reason |
| Delete an account with no history                                       | `RecordRetention::deleteAccount()`                                                      | `ValidationException` (`account`)                      |
| Delete any protected record                                             | `$model->delete()`; the model checks itself                                             | `ProtectedRecordException` → 409 JSON, or a form error |
| Remove a product from sale                                              | Archive (`archived_at`) through the supplier product controller                         | —                                                      |
| Hold or release stock                                                   | `InventoryService::reserve / commit / release`                                          | Shortfall result, never negative stock                 |
| Create an order                                                         | Checkout only (the split, the snapshot from batch A, the stock hold, the payment start) | Validation errors                                      |
| Move an order's status                                                  | `Seller\OrderController` today; `OrderService::transition()` from batch B               | 422 for a step that is not allowed                     |
| Record a staff decision                                                 | `AdminAction::record()`; `AuditLog::record()` with subject and reason from batch B      | —                                                      |

Wrap any change to more than one row in `DB::transaction`, and lock rows that can race (`lockForUpdate`), as `InventoryService` and `BusinessRoleService` do.

## 6. Contracts between backend and interfaces

| Contract                        | Today                                                                                                              | Rule                                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Inertia page props              | Shaped in the controller; types in `resources/js/types` and next to each page or module (`admin-centre/types.ts`). | Change the PHP payload and its TypeScript type in the same commit; `npm run types:check` must pass.                                      |
| Route helpers                   | Wayfinder generates `resources/js/actions` and `resources/js/routes` from the Laravel routes.                      | Use the generated helpers in pages, never hand-typed URLs for app routes. Run `npm run build` (or `composer setup`) after route changes. |
| Validation and refusal messages | `ValidationException` with a field key; the page shows `errors.<key>`.                                             | Messages are plain sentences a person can act on, written once in the service.                                                           |
| Protected records               | `ProtectedRecordException`: 409 `{ "message" }` for JSON, `errors.record` for forms.                               | Do not catch it to hide the reason.                                                                                                      |
| JSON API (proposed)             | Designed in [api-reference.md](api-reference.md) and [openapi.yaml](openapi.yaml); not built.                      | `/api/v1`, session authentication first; resources reuse the same services; token authentication is deferred (D-23).                     |
| Money in payloads               | Decimal strings or numbers rounded to 2 places, currency UGX.                                                      | Never send floats for storage; never recalculate a stored amount.                                                                        |
| Dates                           | ISO 8601; shown in Africa/Kampala time.                                                                            | —                                                                                                                                        |

## 7. Guidance for each interface

### Marketplace and checkout (customers)

- Read products only through `Catalog` and `Product::published()`. Prices through broker listings come from `BrokerPricingService::unitPrice()`.
- Checkout and payment code changes need approval. Batch A adds the order snapshot inside the existing checkout transaction without changing payment logic.
- Settings uses `RecordRetention::accountDeletionBlock()` (built) and, from batch A, `AccountClosureService::closureBlock()` to offer Delete or Close.

### Supplier Centre

- Products start `pending_review`; archiving removes them from sale and keeps history; deletion of anything sold is refused.
- Orders: move status only through the order controller (later `OrderService`); show the stored amounts and, from batch A, the snapshot.
- Partnerships: decisions never change anyone's role. Do not offer commission options (D-09).
- Keep sample data visibly separate from live data.

### Broker Centre

- A broker lists only products of suppliers with an approved partnership (`BusinessAccess::partnershipBlock()`); listings reference the supplier's product and stock, never copies.
- Earnings are the markup stored on each order. Never show customer contact details.
- Becoming a broker: from batch D through broker onboarding; until then only the audited console command.

### Operations, Support and Finance workspaces

- Sections per role come from `WorkspaceController`; route middleware enforces them.
- Every decision that needs a reason (reject, request changes, hold, suspend, close) must require it in the form and in the service.
- Finance reads amounts from orders and payouts; payout approval stays paused until the ledger exists (batch G).

### Super Admin Centre

- `resources/js/components/admin-centre`; data from `WorkspaceController`; pages marked LIVE or SAMPLE in `nav.ts`.
- Access buttons read `sellingBlock`, `brokerBlock`, `staffBlock` and `conflicts` from `AdminPeople` and show the reason instead of offering a change the server will refuse.
- When a module's backend lands, replace the page's sample data with live props from the same service the other interfaces use, and switch the label. Never mix sample figures with live ones.

### Console commands and scheduled jobs

- Use the same services. `shopmate:assign-role` goes through `BusinessRoleService`; audit entries from the console have `actor_id` null and `via: console`.
- Reports (`shopmate:audit-roles`, and from batches A–C `shopmate:snapshot-report`, `shopmate:check-foreign-keys`) are read-only. A command that changes data must be idempotent, log what it changed, and never delete history.

### Future mobile app and partner integrations

- Use `/api/v1` once it is approved and built (Phase 7); until then there is no JSON API.
- The API calls the same services and returns the same refusal messages; no rule is reimplemented in the client.

## 8. Adding a feature or a table

1. Find the module in [database-schema.md](database-schema.md) and its rules in [business-rules.md](business-rules.md).
2. If you need a table or column, propose it in these documents and get approval (see [decisions.md](decisions.md)). Do not add it in your feature branch first.
3. Write the migration to the rules in [migration-batches.md](migration-batches.md): additive, re-runnable, names within 64 characters, portable types, money keys `restrict`.
4. Give a new money, order or audit model `ProtectsHistory`, `#[UseEloquentBuilder(ProtectedBuilder::class)]` and its rule in `RecordRetention`.
5. Put the logic in a service method; validate in a Form Request; authorize with middleware (and policies once they exist).
6. Record history (events table, audit log) and notify the affected person.
7. Write feature tests for the happy path, each refusal and each role that must not get in; keep `FinancialRecordProtectionTest` and `BusinessAccessBypassTest` passing.
8. Update the matching document in this folder in the same pull request.
9. Run `npx vp check --fix` and `composer ci:check`; open the pull request to `staging`; wait for both `ci` and `mariadb`.

## 9. Coordination between developers

| Topic           | Agreement                                                                                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source of truth | This folder for design; `app/Services` and `app/Support` for rules; migrations for schema.                                                                                             |
| Shared files    | Changes to `BusinessAccess`, `BusinessRoleService`, `RecordRetention`, `BrokerPricingService`, `InventoryService`, `routes/web.php` and migrations are reviewed by the lead developer. |
| Branches        | Work branches from `staging`; pull requests to `staging`; `main` only by the lead developer.                                                                                           |
| Conflicts       | Do not resolve a conflict in shared rules by choosing one side silently; raise it in the pull request.                                                                                 |
| New services    | Named for their domain in `app/Services`; one public method per business action; refusals as `ValidationException` with a plain message.                                               |

## 10. Deferred: do not build yet

Platform fees and markup caps (D-14); earnings availability and payout schedule (D-15); refund and settlement policies (D-16); checkout and payment structure (D-11); legacy role migration (D-01); token authentication (D-23); final staff permissions (D-22); identity-document and personal-data retention periods (D-21); every migration until approved.

## 11. Naming

| In the database                          | In code and interfaces |
| ---------------------------------------- | ---------------------- |
| `seller`, `seller_id`, `seller_profiles` | supplier, shop         |
| `broker_applications`                    | partnership            |
| `sourcing_requests`                      | buyer request          |
| `platform_fee_amount`                    | platform charge        |

Existing database names stay where renaming would add migration risk (approved).

## 12. Local checks

```bash
npx vp check --fix
composer ci:check
```

Put PHP 8.4 first on the path before Composer commands. Set `PAO_DISABLE=1` to see full PHPStan and PHPUnit output. The test suite needs `npm run build` or a running Vite dev server. Migrations must also pass on MariaDB 11.4 (the `mariadb` CI job).
