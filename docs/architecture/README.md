# Aire architecture reference

This folder is the shared technical reference for every developer working on Aire. It describes the backend as it exists on the working branch and the centralized architecture proposed for review: one backend for customers, suppliers, brokers, administrators and staff.

**Status: revised 14 December 2026.** Most of what this folder first proposed is now built and live on the integration branch: batches A to K, the Admin Centre, the JSON API, Request a Product, cash on delivery, broker storefronts, Aire BI and the marketplace location system. Documents that still say _Proposed_ are the design record; [implementation-status.md](implementation-status.md) says what is built. For a one-document explanation of the whole system, start with the root [README.md](../../README.md).

| Document                                                         | What it covers                                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [aire-bi.md](aire-bi.md)                                         | Aire BI: events, privacy, storage, aggregation, history, the 48 pages, geography, location, exports, commands   |
| [broker-storefronts.md](broker-storefronts.md)                   | Broker storefronts, listings, earning models and how orders reach the supplier                                  |
| [homepage-hero.md](homepage-hero.md)                             | The homepage hero and its content rules                                                                         |
| [scheduler-gap.md](scheduler-gap.md)                             | The scheduler and queue worker that must run in production, and every scheduled command                         |
| [implementation-status.md](implementation-status.md)             | What is built: batches A to K, the Admin Centre contract, `/api/v1`, policies kept off, decisions still needed  |
| [database-schema.md](database-schema.md)                         | The 13 modules: existing and proposed tables, columns, keys, delete rules, statuses, services                   |
| [erd.md](erd.md)                                                 | Entity relationship diagrams by module                                                                          |
| [business-rules.md](business-rules.md)                           | Shared rules and workflows every interface must follow                                                          |
| [api-reference.md](api-reference.md)                             | Existing routes and the proposed JSON endpoints, by module                                                      |
| [openapi.yaml](openapi.yaml)                                     | Machine-readable contracts for representative proposed JSON endpoints                                           |
| [permissions-matrix.md](permissions-matrix.md)                   | Roles, permissions and ownership rules                                                                          |
| [implementation-plan.md](implementation-plan.md)                 | The phased plan after approval, with the proposed migrations in order                                           |
| [integration-guide.md](integration-guide.md)                     | How every interface consumes the shared backend                                                                 |
| [supplier-centre.md](supplier-centre.md)                         | The Supplier Centre: data sources, supplier and admin links, integrity rules, reconciliation, deferred items    |
| [references.md](references.md)                                   | The mandatory reference-number standard: ReferenceService, prefixes, idempotency                                |
| [decisions.md](decisions.md)                                     | Decisions taken, vulnerabilities resolved, open findings and approvals still required                           |
| [data-protection.md](data-protection.md)                         | Why deleting users or products deleted paid orders, stage 1 (built) and the staged fix                          |
| [migration-batches.md](migration-batches.md)                     | The 22 proposed migrations in 11 batches, with risks, rollback and tests                                        |
| [batches-a-b-c-specification.md](batches-a-b-c-specification.md) | Exact specification of batches A, B and C (closure, snapshots, audit, order history, foreign keys) for approval |

## Labels used throughout

| Label            | Meaning                                                                   |
| ---------------- | ------------------------------------------------------------------------- |
| **Existing**     | Built on the working branch today. Verified against the code.             |
| **Needs change** | Exists, but conflicts with an agreed rule or another part of the system.  |
| **Proposed**     | Designed here, waiting for approval. Not built.                           |
| **Future**       | Recorded so the design leaves room for it. Not planned for the next work. |

## Baseline

- Branch `frontend/ciscocherop`, which includes `origin/main` at `e91172a` (MariaDB 11.4 CI job, deployment recovery option, updated development instructions), the restored Super Admin Centre (`7adfe42`) the business-access fix (`c80d312`) and stage 1 of the financial data protection.
- Stack: Laravel 13, Inertia 3 with React 19 and TypeScript, Fortify (email, two-factor, passkeys), Socialite (Google), Flutterwave hosted checkout. SQLite locally; MariaDB 11.4 in production and in the `mariadb` CI job.
- Counts on 14 December 2026: 72 migrations, 63 models, 62 controllers, 44 services, 25 support classes, 12 enums, 38 Admin Centre section classes, 19 artisan commands, about 256 routes. 545 tests pass on SQLite and on MariaDB 11.4. The baseline above is the original review baseline.
- The superadmin interface is the **Super Admin Centre** (`resources/js/components/admin-centre`): 36 pages, of which 12 show live data and the rest are clearly labelled samples until their modules exist (D-29).
- There is no `routes/api.php` and no token authentication package. Every route today is a web (session) route.
