# ShopMate

ShopMate is a multi-vendor marketplace connecting customers, verified suppliers (sellers), brokers, and platform operations teams across Uganda, built with **Laravel 13**, **React + TypeScript**, **Inertia.js**, and **Tailwind CSS**, with **Flutterwave** payment integration.

---

## Mandatory Development and Contribution Requirements

> **These requirements are compulsory** for every human developer and every AI coding agent, whatever the size of the change. AI coding agents must also read and follow [AGENTS.md](AGENTS.md) before they start any work. Both documents are part of the repository's rules and are not optional advice.

### Before every commit

Run both commands, in this order, before you commit:

```bash
npx vp check --fix
composer ci:check
```

- `npx vp check --fix` formats and lints the frontend and all Markdown files, and fixes what it can. It changes files, so review what it changed.
- `composer ci:check` runs what GitHub's `ci` job runs: formatting and lint, the TypeScript check, Pint, PHPStan and the PHPUnit tests, on SQLite.
- GitHub also runs the PHPUnit tests and every migration on **MariaDB 11.4** (the `mariadb` job), because production uses it and SQLite is more forgiving. Both jobs must pass before a change counts as complete, and before production deployment. Keep database object names within 64 characters.
- Fix every failure at its cause, then run `composer ci:check` again until it passes. Do not commit or push changes that you know fail.
- This applies to frontend and backend code, Markdown and other documentation, configuration, image assets and attribution files, database migrations and seeders, dependencies and build configuration.
- You need PHP 8.4 and Node.js 22. After a fresh clone, or when routes change, run `composer setup` once so the generated route helpers exist.

**Why this matters.** CI recently failed repeatedly because new `CREDITS.md` files for product, category, banner and shop photographs were not formatted. That blocked production deployment. The formatter checks Markdown tables too, so run `npx vp check --fix` after you create or edit any `.md` file.

### Branches

| Branch    | Purpose                                                                                                                                                                                                                                               |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `staging` | Team integration branch. Contributions from other developers are collected here. All ordinary contributors submit pull requests that target `staging`, and they must pass CI before merging.                                                          |
| `main`    | Lead development and production branch. It holds reviewed, approved, production-ready changes, and it is the only branch that is deployed. Only the lead developer, or maintainers the lead has explicitly authorized, may integrate changes into it. |

How to contribute:

```bash
git switch staging
git pull
git switch -c <short-description>   # your own working branch, from staging
# ...work, then run both commands above...
git push -u origin <short-description>
```

Then open a pull request that targets `staging`.

- When the lead developer changes `main` directly, those changes must be synchronized back into `staging`.
- Do not create additional permanent branches without authorization. Working branches are temporary: delete them after they are merged.
- Before committing or pushing, check which branch you are on and where the work is meant to go. AI coding agents must state both.

### Reference numbers

Every reference that the system generates for a record (such as `ORD-7K9M-4X2P`) must come from `App\Services\ReferenceService` through the `HasReference` trait, never from `Str::random()`, `uniqid()`, a counter or a database id. See [docs/architecture/references.md](docs/architecture/references.md).

### CI and deployment

- CI must pass before a contribution counts as complete. Never merge a pull request with a failed required check.
- Never bypass, disable or weaken a CI check. Never remove a test because it fails. Never suppress an error without resolving its cause.
- Production deployment is **manual** and only from `main`. Never enable automatic deployment (the `AUTO_DEPLOY` repository variable) without explicit authorization.
- Never change deployment scripts, production configuration or server infrastructure without authorization. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Code quality and preservation

- Follow the existing architecture and conventions, and preserve existing functionality unless you are told to change it.
- Keep changes focused. Avoid unrelated modifications, and preserve other developers' work.
- Preserve image credits, attribution and licensing information. Every folder of photographs has a `CREDITS.md`; add an entry in the same table format when you add an image.
- Never commit credentials, secrets, `.env` files or other sensitive information.
- Never use force pushes or destructive Git commands without authorization.
- Review the complete Git diff before committing, and write a clear, descriptive commit message.

### Completion report

When you finish a task, report:

- the features implemented or issues resolved;
- the files created, modified or removed;
- any database or configuration changes;
- the formatting and CI results;
- known limitations and unresolved issues;
- decisions you made without explicit instructions;
- your current branch, and the commit hash if you committed;
- the push and pull request status, where applicable.

Do not report a task as complete if the required checks are failing or were not run. If a check could not be run, say which one and why, and do not claim that the change passed CI.

---

## Prerequisites

- **PHP `>= 8.4.1`** (with `pdo_sqlite` / `pdo_pgsql`, `mbstring`, `openssl`, `curl`, `zip` extensions)
- **Composer**
- **Node.js 22** (the version CI and production use) & **npm**

> **Windows (Herd Lite) note:** If an older PHP (e.g. XAMPP PHP 8.2) is first in your `PATH`, prepend Herd Lite's PHP 8.4+ binary before running Composer, Artisan, or `npm run build`:
>
> ```powershell
> $env:PATH = "$env:USERPROFILE\.config\herd-lite\bin;$env:PATH"
> php --version
> ```

---

## Local Setup

1. **Clone the repository**

    ```bash
    git clone https://github.com/Julius-Mukubya/ShopMate.git
    cd ShopMate
    ```

2. **Install dependencies**

    ```bash
    composer install
    npm install
    ```

3. **Configure environment**

    ```bash
    cp .env.example .env
    php artisan key:generate
    ```

    By default, `.env.example` uses SQLite (`DB_CONNECTION=sqlite`). Create `database/database.sqlite` if it does not already exist, or configure PostgreSQL / MySQL in `.env`.

4. **Run migrations and seed demo data**

    ```bash
    php artisan migrate --seed
    ```

    This runs `DatabaseSeeder`, which seeds all role accounts (`RoleUsersSeeder`) and featured marketplace products (`FeaturedProductSeeder`).

5. **Start the development servers**

    In terminal 1 (Vite frontend):

    ```bash
    npm run dev
    ```

    In terminal 2 (Laravel backend):

    ```bash
    php artisan serve
    ```

    Open `http://127.0.0.1:8000` in your browser.

---

## Default Seeded Credentials

After running `php artisan migrate --seed` (or `php artisan db:seed --class=RoleUsersSeeder`), the following verified accounts are available for testing.

**Default password for all seeded accounts:** `password`

| Role                           | Email                    | Default Workspace / Route |
| ------------------------------ | ------------------------ | ------------------------- |
| **Customer**                   | `customer@shopmate.ug`   | `/` (orders at `/orders`) |
| **Seller (Verified Supplier)** | `supplier@shopmate.ug`   | `/seller/dashboard`       |
| **Broker**                     | `broker@shopmate.ug`     | `/broker/dashboard`       |
| **Operations Admin**           | `operations@shopmate.ug` | `/admin/operations`       |
| **Support Admin**              | `support@shopmate.ug`    | `/admin/support`          |
| **Finance Admin**              | `finance@shopmate.ug`    | `/admin/finance`          |
| **Superadmin**                 | `superadmin@shopmate.ug` | `/admin/dashboard`        |

**Production:** these accounts are never seeded when `APP_ENV=production`, and the container start script replaces any leftover default passwords. To create or recover a superadmin, set `SHOPMATE_ADMIN_EMAIL` and `SHOPMATE_ADMIN_PASSWORD` (12 or more characters), redeploy, sign in, then remove both.

**Demo marketplace (development only):** `php artisan db:seed` also creates demonstration shops, products with generated photos, brokers, requests, reviews and sample orders. It is safe to run again. Extra accounts use `demo.<name>@shopmate.ug` (for example `demo.fashion`, `demo.electronics`) with the password `password`.

**Product photos:** run `php artisan storage:link` once. PHP needs the `gd` and `exif` extensions, and `upload_max_filesize` of at least 8M. Choose the disk with `PRODUCT_IMAGE_DISK`. `php artisan shopmate:prune-product-images` removes unused files.

**Request a Product:** photos of offers and of request-only products are private. They are stored on `PRODUCT_PRIVATE_IMAGE_DISK` (default `local`, `storage/app/private`) and served only to the people on the request and to staff. Production needs the scheduler and a queue worker running; see [docs/architecture/scheduler-gap.md](docs/architecture/scheduler-gap.md) for the exact commands.

> **Note:** Public registration (`/register`) always creates a `customer` account. Role assignment is intentionally restricted to CLI or admin management.

**Aire BI:** the Super Admin Centre includes Aire BI, a business intelligence area. See [docs/architecture/aire-bi.md](docs/architecture/aire-bi.md) for how it works and the commands it adds (`bi:aggregate`, `bi:insights`, `bi:backfill`, `bi:prune`).

---

## Role Assignment & Product Workflow

- **Assign a role via CLI:**

    ```bash
    php artisan shopmate:assign-role user@example.com seller
    php artisan shopmate:assign-role user@example.com broker
    php artisan shopmate:assign-role user@example.com operations
    php artisan shopmate:assign-role user@example.com superadmin
    ```

    Supported roles: `customer`, `seller`, `broker`, `operations`, `support`, `finance`, `superadmin`.

    The command follows the same rules as the admin screens (`App\Support\BusinessAccess`, applied by `App\Services\BusinessRoleService`):
    - `seller` only gives selling back to an account whose supplier application was approved. New suppliers apply from **Sell on Aire** and are approved under Verification.
    - `broker` is the only way to make a broker until broker onboarding exists. It refuses suppliers, supplier applicants and accounts with conflicting roles.
    - Staff roles are refused for suppliers and brokers, and for accounts that own products or broker listings.
    - Every change is written to the admin activity log. Run `php artisan shopmate:audit-roles` to list accounts whose roles conflict; nothing is converted automatically.

- **Product submission & moderation:**
    - Sellers submit products at `/seller/products` or `/seller/dashboard` (new submissions start in `pending_review`).
    - Operations admins and Superadmins approve or reject submissions at `/admin/operations/moderation`.
    - Approved products appear in the public storefront (`/`, `/products`, `/category/{slug}`) and are available for brokers to promote.

---

## Production Deployment (Docker / Render + Neon PostgreSQL)

The repository includes a `Dockerfile` and `docker/start.sh` configured for Render web services with persistent PostgreSQL (e.g., Neon):

- Leave the Render **Root Directory** blank, since the app is at the repository root.
- Configure the following environment variables:
    - `APP_KEY` (generated via `php artisan key:generate --show`)
    - `APP_URL` (your live `https://...onrender.com` URL)
    - `APP_ENV=production`
    - `APP_DEBUG=false`
    - `DB_CONNECTION=pgsql`
    - `DB_URL` (PostgreSQL connection string with `?sslmode=require`)
    - `FLW_PUBLIC_KEY`, `FLW_SECRET_KEY`, `FLW_WEBHOOK_SECRET_HASH` (for Flutterwave payments)
- On container boot, `docker/start.sh` runs `php artisan migrate --force` automatically, caches config/routes/views, and starts Apache.

---

## Production Deployment (VPS)

Deployment to <https://shop.resnetsystems.com> is started by hand from the `deploy` workflow, and can be made automatic once verified. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the steps, secrets and recovery.

---

## Running Tests & Type Checks

Before every commit, run the two commands in [Mandatory Development and Contribution Requirements](#mandatory-development-and-contribution-requirements):

```bash
npx vp check --fix
composer ci:check
```

To run one part of `composer ci:check` while you work:

```bash
npm run check          # formatting and lint
npm run types:check    # TypeScript
composer lint:check    # Pint
composer types:check   # PHPStan
php artisan test       # PHPUnit
```

### Running the tests on MariaDB

CI runs the migrations and tests on MariaDB 11.4. To do the same locally, start a MariaDB 11.4 server, create an empty database, and point the tests at it with environment variables (they override `phpunit.xml`). PHP needs the `pdo_mysql` extension.

```bash
DB_CONNECTION=mariadb DB_HOST=127.0.0.1 DB_PORT=3306 DB_DATABASE=shopmate_ci \
DB_USERNAME=root DB_PASSWORD=<password> php artisan test
```

Use a throwaway database: the tests empty it. Never point them at a database that holds data you want to keep.
