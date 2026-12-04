# Integration guide

Status: revised 5 December 2026. See [README.md](README.md) for the labels.

This guide is for developers working on the marketplace, the Supplier Centre, the Broker Centre, the admin workspaces, or a future mobile app. It explains how to use the shared backend so that every interface follows the same rules.

## The one rule

**Business rules live on the server, once.** Interfaces call services through controllers. An interface may hide a button that a rule forbids, but the server always checks again. If you find yourself writing a rule in TypeScript (who may approve, what a status may become, how money is split), stop and call or add a service method instead.

## Where things live

| You need                                    | Use                                                                                                                                                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who may become a supplier or broker         | `App\Support\BusinessAccess` (`supplierBlock`, `brokerBlock`, `partnershipBlock`, `sellingRestoreBlock`, `staffRoleBlock`, `conflicts`)                                                                                               |
| Changing anyone's business or staff role    | `App\Services\BusinessRoleService`. Never write `role`, `can_sell` or `can_broker` anywhere else.                                                                                                                                     |
| Recording an administrative action          | `App\Models\AdminAction::record($actor, $action, $target, $details)`; `$actor` is null for the console                                                                                                                                |
| Whether a record may be deleted             | `App\Services\RecordRetention`. Protected models refuse on their own; for a new money, order or audit model add `ProtectsHistory`, `#[UseEloquentBuilder(ProtectedBuilder::class)]` and its rule. Products are archived, not deleted. |
| An account's business role                  | `$user->businessRole()`, `canSell()`, `canBroker()`. Never read `can_sell` / `can_broker` directly.                                                                                                                                   |
| Supplier onboarding steps and decisions     | `App\Services\SupplierApplicationService`, `App\Support\SupplierApplicationRules`                                                                                                                                                     |
| Private documents                           | `App\Services\SupplierDocumentStore`; serve through the authorized routes only                                                                                                                                                        |
| Product cards, shops, categories            | `App\Support\Catalog`, `ProductFilters`, `ShopDirectory`                                                                                                                                                                              |
| Prices, markups and the order split         | `App\Services\BrokerPricingService`                                                                                                                                                                                                   |
| Stock: availability, holds, commit, release | `App\Services\InventoryService`                                                                                                                                                                                                       |
| Cart                                        | `App\Services\CartService`                                                                                                                                                                                                            |
| Payment verification                        | `App\Services\FlutterwaveService` (via `FlutterwaveController`)                                                                                                                                                                       |
| Product images                              | `App\Services\ProductImageService`                                                                                                                                                                                                    |
| Settings                                    | `App\Models\PlatformSetting::getValue()`; only the superadmin changes them                                                                                                                                                            |
| Status names and labels                     | The enums in `app/Enums`. Do not hard-code status strings in pages.                                                                                                                                                                   |

Proposed services (not built) are listed in [api-reference.md](api-reference.md) with a dagger.

## Adding a feature: the checklist

1. Find the domain in [database-schema.md](database-schema.md) and the rules in [business-rules.md](business-rules.md).
2. If the change needs a new table or column, stop and ask for approval (schema changes are listed in [decisions.md](decisions.md)).
3. Put the logic in a service method. Never delete a record that money, orders or audit history refer to: archive or close it ([data-protection.md](data-protection.md)). Wrap anything that changes more than one row in `DB::transaction` and lock rows that can race (`lockForUpdate`), as `InventoryService` does.
4. Validate in a Form Request.
5. Authorize with the existing middleware (`role:…`, `capability:…`) and, once they exist, a policy.
6. Record history: write the module's events table, and the audit log for consequential admin actions.
7. Notify the affected person with a database notification (see `SupplierApplicationUpdated`).
8. Write a feature test for the happy path, each refusal, and each role that must not get in.
9. Shape the response for the interface in the controller (Inertia props or an API Resource). Keep personal data to what that role may see (see [permissions-matrix.md](permissions-matrix.md)).
10. Run `npx vp check --fix` and `composer ci:check`.

## For each interface

### Marketplace and checkout

- Show only published products (`Product::isPublished()` via `Catalog::products()`).
- Prices shown through a broker listing come from `BrokerPricingService::unitPrice`, never from adding the markup in the page.
- Checkout and payment are out of scope for changes right now.

### Supplier Centre

- Products start in `pending_review`; show the moderation note when rejected.
- Partnership decisions go through the supplier partnership routes. Do not offer commission options (D-09).
- Sample data must stay visibly separate from live data.

### Broker Centre

- A broker lists only products from suppliers with an approved partnership. Show the reason from `BusinessAccess::partnershipBlock` when not allowed.
- Never show customer contact details to brokers.

### Super Admin Centre and staff workspaces

- The superadmin sees the **Super Admin Centre** (`resources/js/components/admin-centre`: `centre.tsx`, `shell.tsx`, `kit.tsx`, `nav.ts`, `modules/*`). Operations, support and finance see their workspaces in `pages/admin/dashboard.tsx`. Data comes from `WorkspaceController`.
- Each Centre page is marked LIVE or SAMPLE in `nav.ts`. Sample data lives in `resources/js/data/admin` and must never be mixed with live figures; buttons on sample records change nothing. When a module is built, replace the sample with live props and switch the label.
- Access buttons read `sellingBlock`, `brokerBlock`, `staffBlock` and `conflicts` from the server (`AdminPeople`) and show the reason instead of offering a change the server will refuse.
- Where data does not exist yet, say so on the screen. Never fill gaps with invented numbers.
- Actions that need a reason (reject, request changes, hold, suspend) must require it in the form and the server.

### Future mobile app or partners

- Use the `/api/v1` endpoints in [openapi.yaml](openapi.yaml) once Phase 7 is approved and built. Until then there is no JSON API.

## Naming

| In the database                          | In code and interfaces |
| ---------------------------------------- | ---------------------- |
| `seller`, `seller_id`, `seller_profiles` | supplier, shop         |
| `broker_applications`                    | partnership            |
| `sourcing_requests`                      | buyer request          |
| `platform_fee_amount`                    | platform charge        |

## Local checks

```bash
npx vp check --fix
composer ci:check
```

Migrations must also pass on MariaDB 11.4 (the `mariadb` CI job; see the README for running it locally). On Windows, put PHP 8.4 first on the path before Composer commands. Set `PAO_DISABLE=1` to see full PHPStan and PHPUnit output. The test suite needs either `npm run build` or a running Vite dev server.
