# Aire architecture reference

This folder is the shared technical reference for every developer working on Aire. It describes the backend as it exists on the working branch and the centralized architecture proposed for review: one backend for customers, suppliers, brokers, administrators and staff.

**Status: revised 5 December 2026, for review.** Stage 1 of the data protection (code only) is built. Nothing else marked _Proposed_ has been built; several decisions are approved in principle (see [decisions.md](decisions.md)). No migration, model, service or endpoint described as proposed exists yet.

**Built since:** batches A to K and the Admin Centre now exist on `frontend/ciscocherop` (draft pull request #5). See [implementation-status.md](implementation-status.md) for what is built; this document remains the design record.

| Document                                                         | What it covers                                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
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
- 32 migrations, 26 models, 44 controllers, 111 routes, 8 enums, 11 services, 12 support classes. 13 models are protected from deletion by `RecordRetention`.
- The superadmin interface is the **Super Admin Centre** (`resources/js/components/admin-centre`): 36 pages, of which 12 show live data and the rest are clearly labelled samples until their modules exist (D-29).
- There is no `routes/api.php` and no token authentication package. Every route today is a web (session) route.
