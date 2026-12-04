# Implementation plan

Status: revised 4 December 2026. See [README.md](README.md) for the labels.

**Nothing below starts until the architecture is reviewed and the relevant decisions in [decisions.md](decisions.md) are approved.** Each step is a separate pull request to `staging`, passes `npx vp check --fix`, `composer ci:check` and the `mariadb` CI job, and leaves existing features working.

## Principles for every phase

- Additive migrations only. No applied migration is edited, no column dropped, no data deleted. The only alteration proposed is cascade → restrict on money foreign keys (stage 3 of [data-protection.md](data-protection.md)).
- Every migration runs on SQLite and MariaDB 11.4, keeps names within 64 characters, gives long indexes and foreign keys explicit short names, and can run again over a half-finished attempt (`Schema::hasTable`, `hasColumn`, `hasIndex`).
- Business rules go in services and policies, called by both web and JSON controllers.
- Each new table gets a model, an enum for its statuses, a factory and feature tests before any interface uses it.
- The Super Admin Centre is the superadmin interface. New pages follow its shell, kit and LIVE / SAMPLE labelling.
- No new rate, fee, schedule or financial policy is coded without written approval. No new dependency without approval.

## Done

| Phase                  | Result                                                                                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Audit and architecture | This folder.                                                                                                                                                    |
| Super Admin Centre     | Restored on top of `main` and wired to supplier applications and document settings (`7adfe42`).                                                                 |
| Business access        | All admin and console role changes go through `BusinessRoleService` and `BusinessAccess`; 15 bypass regression tests (`c80d312`). Vulnerabilities V-01 to V-06. |

## Phase 3 — Data protection and foundations

| Step | Work                                                                                                                                                                                         | Schema      | Depends on |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ---------- |
| 3.1  | **Deletion block** (code only): `AccountClosureService::deletionBlock`; profile deletion refused for accounts with history; model `deleting` guards on `User`, `Product`, `Order`, `Payout`. | None        | D-05       |
| 3.2  | **Account closure**: `users.closed_at`, `closed_reason`, `anonymised_at`; closing anonymises personal fields and keeps records.                                                              | Additive    | D-05, D-31 |
| 3.3  | **Restrict foreign keys** on orders, payouts, stock reservations, seller profiles, applications and their documents and events. Manual deployment window.                                    | Alters keys | 3.1, D-32  |
| 3.4  | **Sale snapshot** columns on `orders`, filled at checkout; old rows backfilled where the source still exists.                                                                                | Additive    | D-05       |
| 3.5  | Policies for products, orders, partnerships, applications, payouts and support cases, with no behaviour change.                                                                              | None        | D-24       |
| 3.6  | **Audit log**: extend `admin_actions` with `subject_type`, `subject_id`, `reason`, `ip_address`; record application decisions, moderation, payouts and settings changes.                     | Additive    | D-30       |
| 3.7  | `order_events`, written by checkout, payment settlement and supplier updates.                                                                                                                | New table   | D-12       |
| 3.8  | Business role single source: data migration from flags to `role` once `shopmate:audit-roles` is clean.                                                                                       | Data only   | D-01       |

## Phase 4 — Business modules

Each item is independent and can be its own pull request.

| Item | Module | Work                                                                                                                                               | Depends on |
| ---- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 4.1  | 2      | Broker onboarding: `supplier_applications.kind`, `broker_profiles`, same review, documents and notifications. Then remove the console broker path. | D-07, D-33 |
| 4.2  | 3      | `document_reviews`.                                                                                                                                | —          |
| 4.3  | 4      | `PartnershipService`, `partnership_events`; commission options hidden; `seller_profiles` location and status columns.                              | D-09, D-34 |
| 4.4  | 5      | `categories`, `category_attributes`, `products.category_id`; `product_moderation_events`.                                                          | D-25       |
| 4.5  | 5      | `inventory_movements` written by `InventoryService` and stock edits.                                                                               | —          |
| 4.6  | 1      | `user_addresses`.                                                                                                                                  | D-02       |
| 4.7  | 9      | `deliveries`, `delivery_events`.                                                                                                                   | —          |
| 4.8  | 8      | `payment_attempts`, `ledger_entries` (append-only), `settlements`. Read-only earnings views.                                                       | D-14, D-15 |
| 4.9  | 8      | Payouts against the ledger: `payout_accounts`, `payout_items`, new statuses. Requests reopen only with a release rule.                             | D-15       |
| 4.10 | 8      | `refunds` with reversing ledger entries (no provider refund call yet).                                                                             | D-16       |
| 4.11 | 7, 11  | `return_requests`, `disputes`, `dispute_evidence`, `support_case_replies`.                                                                         | D-22       |
| 4.12 | 11     | `conversations`, `conversation_participants`, `messages`, copying `store_messages`; `notification_preferences`.                                    | D-18       |
| 4.13 | 10     | Review columns and verified purchases; `content_reports`, `moderation_actions`.                                                                    | D-13       |
| 4.14 | 12     | `banners`, `featured_placements`, `announcements`.                                                                                                 | D-19       |
| 4.15 | 13     | `daily_metrics` and the scheduled job that fills it.                                                                                               | —          |
| 4.16 | 6      | `request_offers.order_id`.                                                                                                                         | D-26       |

## Proposed migrations, in order

All additive and re-runnable unless stated. Names shown are the tables or columns; index and key names will be kept under 64 characters.

1. `add_closure_columns_to_users_table` — 3.2
2. `restrict_money_foreign_keys` — 3.3 (**alters existing keys**; one migration per table so a failure stops early)
3. `add_sale_snapshot_to_orders_table` — 3.4
4. `add_audit_columns_to_admin_actions_table` — 3.6
5. `create_order_events_table` — 3.7
6. `copy_legacy_business_flags_to_role` — 3.8 (data only, after review)
7. `add_kind_to_supplier_applications_table`, `create_broker_profiles_table` — 4.1
8. `create_document_reviews_table` — 4.2
9. `add_location_and_status_to_seller_profiles_table`, `create_partnership_events_table` — 4.3
10. `create_categories_table`, `create_category_attributes_table`, `add_category_id_to_products_table`, `create_product_moderation_events_table` — 4.4
11. `create_inventory_movements_table` — 4.5
12. `create_user_addresses_table` — 4.6
13. `create_deliveries_table`, `create_delivery_events_table` — 4.7
14. `create_payment_attempts_table`, `create_ledger_entries_table`, `create_settlements_table` — 4.8
15. `create_payout_accounts_table`, `create_payout_items_table`, `add_tracking_to_payouts_table` — 4.9
16. `create_refunds_table` — 4.10
17. `create_return_requests_table`, `create_disputes_table`, `create_dispute_evidence_table`, `create_support_case_replies_table` — 4.11
18. `create_conversations_tables`, `create_notification_preferences_table` — 4.12
19. `add_moderation_to_product_reviews_table`, `create_content_reports_table`, `create_moderation_actions_table` — 4.13
20. `create_banners_table`, `create_featured_placements_table`, `create_announcements_table` — 4.14
21. `create_daily_metrics_table` — 4.15
22. `add_order_id_to_request_offers_table` — 4.16

Later, on approval: `create_checkouts_table`, `create_order_items_table` (D-11).

## Phase 5 — Super Admin Centre integration

Connect each SAMPLE page of the Centre to its module as the backend lands, one page group per pull request, switching its label to LIVE:

1. Tasks from `TaskQueueService`; Overview figures from `MetricsService`.
2. Verification: broker applications and document reviews.
3. Users: closure; Partnerships.
4. Catalogue: categories and attributes, inventory oversight, content moderation, reviews.
5. Orders: history, deliveries, returns, disputes.
6. Finance: payments, ledger, settlements, refunds, reconciliation.
7. Communication: messages, announcements; Marketing: banners and featured listings.
8. Analytics and the extended audit log.

Load data per page (Inertia partial reloads or the JSON endpoints) instead of one payload for every page.

## Phase 6 — Clean-up of legacy paths

- Stop treating "Seller access request" and "Broker access request" support cases as role requests; remove remaining interface text about the old path (D-06).
- Remove the console broker grant once broker onboarding ships (D-33).

## Phase 7 — JSON API

Needs D-23. `routes/api.php` with `/api/v1`, session authentication first; API Resources reusing the services and policies; Sanctum tokens only if approved; contract tests from [openapi.yaml](openapi.yaml).

## Future

Grouped checkout (D-11); provider refunds and payouts; Aire-managed riders (D-17); reconciliation with provider reports; promotion codes and broker share links; email and SMS notifications.
