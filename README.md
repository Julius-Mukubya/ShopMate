# ShopMate Laravel app

This Laravel 13 + React/Inertia application is being migrated alongside the original Vite frontend.

## Local setup

Use PHP 8.4.1 or later for Artisan, Composer, and Vite's Wayfinder plugin. On this machine, use the PHP executable in Herd Lite rather than the older XAMPP PHP.

```powershell
$env:PATH = "$env:USERPROFILE\.config\herd-lite\bin;$env:PATH"
php --version
php artisan migrate
npm run dev
```

In another terminal, run `php artisan serve` and open `http://127.0.0.1:8000`.

## Role dashboards and product workflow

After signing in with a verified account, `/dashboard` redirects each role to its own workspace:

- Sellers: `/seller/dashboard`
- Superadmins: `/admin/dashboard`
- Operations admins: `/admin/operations`
- Support admins: `/admin/support`
- Finance admins: `/admin/finance`

The seller dashboard submits products for review, and the Operations and Superadmin dashboards can approve or reject those submissions. The seller product list and moderation queue use the database. Other dashboard sections retain the original React project's demo data and interactions; they are not yet connected to backend records.

- Sellers can submit products at `/seller/products`. New submissions always start in `pending_review`.
- Operations admins and superadmins can review them at `/admin/operations/moderation`.
- Public registration always creates a customer account. Assign other roles to existing accounts from the local CLI:

```powershell
php artisan shopmate:assign-role seller@example.com seller
php artisan shopmate:assign-role operations@example.com operations
php artisan shopmate:assign-role admin@example.com superadmin
```

Supported roles are `customer`, `seller`, `superadmin`, `operations`, `support`, and `finance`. Role assignment is intentionally not exposed through public registration.
