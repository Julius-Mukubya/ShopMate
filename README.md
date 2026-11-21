# ShopMate

ShopMate is a multi-vendor marketplace connecting customers, verified suppliers (sellers), brokers, and platform operations teams across Uganda, built with **Laravel 13**, **React + TypeScript**, **Inertia.js**, and **Tailwind CSS**, with **Flutterwave** payment integration.

---

## Prerequisites

- **PHP `>= 8.4.1`** (with `pdo_sqlite` / `pdo_pgsql`, `mbstring`, `openssl`, `curl`, `zip` extensions)
- **Composer**
- **Node.js `>= 20`** & **npm**

> **Windows (Herd Lite) note:** If an older PHP (e.g. XAMPP PHP 8.2) is first in your `PATH`, prepend Herd Lite's PHP 8.4+ binary before running Composer, Artisan, or `npm run build`:
> ```powershell
> $env:PATH = "$env:USERPROFILE\.config\herd-lite\bin;$env:PATH"
> php --version
> ```

---

## Local Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/Julius-Mukubya/ShopMate.git
   cd ShopMate/laravel-app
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

| Role | Email | Default Workspace / Route |
| --- | --- | --- |
| **Customer** | `customer@shopmate.ug` | `/` (orders at `/orders`) |
| **Seller (Verified Supplier)** | `supplier@shopmate.ug` | `/seller/dashboard` |
| **Broker** | `broker@shopmate.ug` | `/broker/dashboard` |
| **Operations Admin** | `operations@shopmate.ug` | `/admin/operations` |
| **Support Admin** | `support@shopmate.ug` | `/admin/support` |
| **Finance Admin** | `finance@shopmate.ug` | `/admin/finance` |
| **Superadmin** | `superadmin@shopmate.ug` | `/admin/dashboard` |

> **Note:** Public registration (`/register`) always creates a `customer` account. Role assignment is intentionally restricted to CLI or admin management.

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

- **Product submission & moderation:**
  - Sellers submit products at `/seller/products` or `/seller/dashboard` (new submissions start in `pending_review`).
  - Operations admins and Superadmins approve or reject submissions at `/admin/operations/moderation`.
  - Approved products appear in the public storefront (`/`, `/products`, `/category/{slug}`) and are available for brokers to promote.

---

## Production Deployment (Docker / Render + Neon PostgreSQL)

The repository includes a `Dockerfile` and `docker/start.sh` configured for Render web services with persistent PostgreSQL (e.g., Neon):

- Set the Render **Root Directory** to `laravel-app`.
- Configure the following environment variables:
  - `APP_KEY` (generated via `php artisan key:generate --show`)
  - `APP_URL` (your live `https://...onrender.com` URL)
  - `APP_ENV=production`
  - `APP_DEBUG=false`
  - `DB_CONNECTION=pgsql`
  - `DB_URL` (PostgreSQL connection string with `?sslmode=require`)
  - `FLW_PUBLIC_KEY`, `FLW_SECRET_KEY`, `FLW_SECRET_HASH` (for Flutterwave payments)
- On container boot, `docker/start.sh` runs `php artisan migrate --force` automatically, caches config/routes/views, and starts Apache.

---

## Running Tests & Type Checks

```bash
npx tsc --noEmit
npm run build
php artisan test
```
