# Aire architecture reference

This folder is the shared technical reference for every developer working on Aire. It describes the backend as it exists on the working branch and the centralized architecture proposed for review: one backend for customers, suppliers, brokers, administrators and staff.

**Status: revised 4 December 2026, for review.** Nothing marked _Proposed_ has been approved or built. No migration, model, service or endpoint described as proposed exists yet.

| Document                                         | What it covers                                                                                  |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| [database-schema.md](database-schema.md)         | The 13 modules: existing and proposed tables, columns, keys, delete rules, statuses, services   |
| [erd.md](erd.md)                                 | Entity relationship diagrams by module                                                          |
| [business-rules.md](business-rules.md)           | Shared rules and workflows every interface must follow                                          |
| [api-reference.md](api-reference.md)             | Existing routes and the proposed JSON endpoints, by module                                      |
| [openapi.yaml](openapi.yaml)                     | Machine-readable contracts for representative proposed JSON endpoints                           |
| [permissions-matrix.md](permissions-matrix.md)   | Roles, permissions and ownership rules                                                          |
| [implementation-plan.md](implementation-plan.md) | The phased plan after approval, with the proposed migrations in order                           |
| [integration-guide.md](integration-guide.md)     | How every interface consumes the shared backend                                                 |
| [decisions.md](decisions.md)                     | Decisions taken, vulnerabilities resolved, open findings and approvals still required           |
| [data-protection.md](data-protection.md)         | Why deleting users or products deletes paid orders, and the staged fix that protects money data |

## Labels used throughout

| Label            | Meaning                                                                   |
| ---------------- | ------------------------------------------------------------------------- |
| **Existing**     | Built on the working branch today. Verified against the code.             |
| **Needs change** | Exists, but conflicts with an agreed rule or another part of the system.  |
| **Proposed**     | Designed here, waiting for approval. Not built.                           |
| **Future**       | Recorded so the design leaves room for it. Not planned for the next work. |

## Baseline

- Branch `frontend/ciscocherop`, which includes `origin/main` at `e91172a` (MariaDB 11.4 CI job, deployment recovery option, updated development instructions), the restored Super Admin Centre (`7adfe42`) and the business-access fix (`c80d312`).
- Stack: Laravel 13, Inertia 3 with React 19 and TypeScript, Fortify (email, two-factor, passkeys), Socialite (Google), Flutterwave hosted checkout. SQLite locally; MariaDB 11.4 in production and in the `mariadb` CI job.
- 32 migrations, 26 models, 44 controllers, 111 routes, 8 enums, 10 services, 12 support classes.
- The superadmin interface is the **Super Admin Centre** (`resources/js/components/admin-centre`): 36 pages, of which 12 show live data and the rest are clearly labelled samples until their modules exist (D-29).
- There is no `routes/api.php` and no token authentication package. Every route today is a web (session) route.
