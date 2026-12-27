# Production deployment

ShopMate runs at <https://shop.resnetsystems.com> on an Ubuntu VPS managed with HestiaCP.

| Item                  | Value                                                            |
| --------------------- | ---------------------------------------------------------------- |
| Application directory | `/home/admin/web/shop.resnetsystems.com/private/shopmate`        |
| Document root         | `<application directory>/public`                                 |
| Deployment data       | `/home/admin/web/shop.resnetsystems.com/private/shopmate-deploy` |
| User                  | `admin`                                                          |
| PHP                   | `/usr/bin/php8.4`                                                |
| Database              | MariaDB                                                          |

The server needs no Node.js, Composer or Docker. It needs `rsync`, `flock`, `curl`, `gzip` and `mariadb-dump` (or `mysqldump`).

## Starting a deployment

Deployment is **manual** until production has been verified.

1. Merge to `main` and wait for the `tests` workflow to succeed. It has two jobs, `ci` (SQLite, formatting, types, PHPStan, tests) and `mariadb` (every migration and test on MariaDB 11.4, the production database). The workflow only succeeds when both pass.
2. On GitHub, open **Actions → deploy → Run workflow**, and choose `main`.

The run refuses a commit whose `tests` run has not succeeded, so a failure in either job blocks deployment. Treat `ci` and `mariadb` as required checks; if branch protection is used on `main` and `staging`, list both.

The `mariadb` job exists because SQLite, which `ci` uses, accepts things that MariaDB rejects (deployment 33 failed on an index name over 64 characters). Keep its image (`mariadb:11.4`) in step with the version in HestiaCP; change both together.

To deploy automatically after every successful `tests` run on `main`, add a repository **variable** (Settings → Secrets and variables → Actions → Variables) named `AUTO_DEPLOY` with the value `true`. Remove it to go back to manual.

## First deployment

Before starting it:

1. On the server, check for edits made by hand: `git -C <application directory> status`. Deployment overwrites them.
2. Record what has been applied: `/usr/bin/php8.4 artisan migrate:status`.
3. Check the website's PHP 8.4 settings listed under **Server settings**.
4. Take a copy of the database and of `.env` to somewhere off the server.
5. Check free space with `df -h`.

Afterwards, sign in as the superadmin, open the homepage and a product page, add a product with a photo, and make one small real payment. Enable `AUTO_DEPLOY` only after this.

A deployment never seeds the database and never creates, changes or disables an account. Do not run `shopmate:secure-default-accounts` on this server unless demonstration accounts were seeded on it.

## What a deployment does

1. The workflow confirms the commit passed `tests` (both the `ci` and `mariadb` jobs) and is still the newest on `main`.
2. It never runs for pull requests.
3. The runner checks out the exact tested commit, installs production Composer packages, and builds the frontend with Node.js 22.
4. `deploy/upload.sh` packages the committed files, `vendor/` and `public/build/`, checks free space, and uploads with `rsync`. Files identical to the live ones are not sent again.
5. `deploy/remote.sh` runs on the server under a lock:
    1. Checks the tools, PHP version, free space, run order and that the site is reachable.
    2. Takes a hard-linked snapshot of the current code.
    3. Turns maintenance mode on.
    4. Backs up the database, after checking there is room.
    5. Copies the new code into place.
    6. Runs `artisan migrate --force`.
    7. Rebuilds the config, route, view and event caches, and restarts queue workers.
    8. Turns maintenance mode off and checks `/` and `/login`.
6. The runner checks `/` and `/login` again from outside.

Seeders, `migrate:fresh` and other destructive database commands are never run.

## Background processes (Scheduler & Queue Worker)

The application requires Laravel's scheduler and queue worker to run continuously in production (see [scheduler-gap.md](architecture/scheduler-gap.md) for the full list of scheduled tasks and queued jobs):

```bash
# Cron (every minute)
* * * * * cd /path/to/app && php artisan schedule:run >> /dev/null 2>&1

# Process manager (Supervisor or systemd), always running
php artisan queue:work --sleep=3 --tries=3 --max-time=3600
```

`deploy/remote.sh` runs `php artisan queue:restart` on each deployment so workers pick up new code cleanly. Ensure `DB_QUEUE_RETRY_AFTER` stays above `300` (default `360`) for `GenerateExport`.

## GitHub secrets

| Secret            | Content                                                                      |
| ----------------- | ---------------------------------------------------------------------------- |
| `VPS_HOST`        | Server hostname or IP address                                                |
| `VPS_USER`        | `admin`                                                                      |
| `VPS_PORT`        | SSH port                                                                     |
| `VPS_SSH_KEY`     | Private key without a passphrase, whose public key `admin` accepts           |
| `VPS_KNOWN_HOSTS` | The server's host key line. For a port other than 22 it starts `[host]:port` |

Host key checking is always on. If the server's host key changes, confirm the new key with the server console before updating `VPS_KNOWN_HOSTS`.

## Server settings

The production `.env` stays on the server and is never changed by a deployment. It should contain at least `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://shop.resnetsystems.com`, `INERTIA_SSR_ENABLED=false`, the database settings and the Flutterwave keys.

Product photos need the PHP `gd` (with WebP) and `exif` extensions, `upload_max_filesize` of at least 8M and `post_max_size` of at least 48M for the site's PHP 8.4 pool.

The frontend is built on GitHub, so `VITE_*` values come from `deploy.yml`, not from the server's `.env`.

The server directory is updated by file copy. Do not run `git pull` or `composer install` there: its `.git` directory no longer describes the files that are running.

## What is never touched

`.env` and `.env.*`, `storage/` (uploads, logs, sessions), `public/storage`, `public/hot`, `.git/`, `node_modules/`, `bootstrap/cache/` and SQLite files in `database/` are never uploaded, copied into the snapshot or restored. The server rebuilds its own compiled caches.

`app/`, `bootstrap/`, `config/`, `database/`, `resources/`, `routes/`, `vendor/` and `public/build/` are made to match the release, so files added there by hand are removed. Elsewhere, files are added or updated but never deleted.

A rollback puts back every file the snapshot holds and removes the files that releases added since, so old and new code are not mixed. Files that exist only on the server survive both.

## Safety checks

- `APP_DIR`, `DEPLOY_DIR` and the uploaded release must be canonical paths: no `..` and no symbolic links. Directories the release writes into may not be links, and a release may not contain a link leading outside itself.
- `DEPLOY_DIR` must be empty or already created by this script.
- Maintenance mode must be confirmed (Laravel's files exist and the site answers 503) before any file changes and again before migrating. Otherwise nothing is changed.
- After going live, `/` and `/login` must name the new release in a `release` meta tag, and the JavaScript and CSS they load must be on disk and downloadable.
- Abandoned uploads are removed after two hours, only under the deployment lock, and never while that release is being uploaded or deployed.
- The upload is refused if `main` has moved on, checked before and after sending. For a deliberate manual deployment of another commit, set `ALLOW_OUTDATED=1`.

## What happens when a deployment fails

| Failure point                              | Result                                               |
| ------------------------------------------ | ---------------------------------------------------- |
| Checks before maintenance mode             | Nothing changes                                      |
| Database backup                            | Site comes back up on the old code                   |
| Copying files                              | Old code restored, site comes back up                |
| A migration                                | **Site stays in maintenance mode**                   |
| After migrations were applied              | **Site stays in maintenance mode**; new code is kept |
| Cache or health check, no migration to run | Old code restored, site comes back up                |
| SSH connection lost                        | The server finishes the job by itself                |

Old code is never put back automatically once a migration has been applied, because it may not understand the new data. Migrations are never reversed.

The log of every run is in `shopmate-deploy/deploy.log`.

## Disk space

Before changing anything, the server requires free space for:

- the release copied into place (its full size, though usually much less is rewritten);
- a database backup, assumed as large as the database itself;
- the same again, in case a migration rebuilds tables;
- 100 MB for temporary files, compiled caches, logs and the snapshot's directory entries;
- 300 MB that stays free.

The upload is checked first, for twice the release size plus the last two amounts. The log shows the figures for each run. If MariaDB keeps its data on another disk, check that disk separately.

It keeps:

- one previous release, which shares unchanged files with the live one;
- up to three database backups, at most 500 MB in total (the newest is always kept);
- one extra backup, set aside before migrating and kept until a deployment succeeds or a later one starts with the site up.

Application logs in `storage/logs` are not managed by deployment. Set `LOG_STACK=daily` in `.env` to have Laravel remove old ones.

Backups are on the same disk as the site, so they do not protect against losing the server.

## Recovery

All commands below run on the server as `admin`.

```bash
APP=/home/admin/web/shop.resnetsystems.com/private/shopmate
DEPLOY=/home/admin/web/shop.resnetsystems.com/private/shopmate-deploy
```

### The site is in maintenance mode after migrations

Read the error in `$DEPLOY/deploy.log` first. If the new code is fine and only the health check was wrong (for example, the server could not reach its own address), bring the site up:

```bash
/usr/bin/php8.4 $APP/artisan up
```

If the code is at fault, prefer fixing it in a new commit and deploying that with the workflow's **force** option (see below).

### A migration failed

MariaDB commits each schema change as it happens. A migration that fails part way leaves its earlier changes in place but is not recorded as applied, and migrations before it in the same run stay applied. The same applies if the server restarts during a migration. Do not run `artisan up`: the new code would run against a half-changed database.

1. Read the error in `$DEPLOY/deploy.log`.
2. See what was applied: `/usr/bin/php8.4 $APP/artisan migrate:status`.
3. MariaDB cannot undo a half-finished schema change, so running the same migration again usually fails. Either:
    - **Restore the database** from the backup taken just before (its name starts with `held-`), then roll back the code. Restoring overwrites anything written since the backup, so keep a copy of the current database first.

        ```bash
        ls -t $DEPLOY/backups
        mariadb -u <user> -p -e 'DROP DATABASE <database>; CREATE DATABASE <database> CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;'
        gunzip -c $DEPLOY/backups/<file>.sql.gz | mariadb -u <user> -p <database>
        ```

        Dropping the database removes tables the failed migration had already created, which a plain restore would leave behind. If the database user may not drop it, empty or recreate it in HestiaCP.

    - **Fix the migration** in a new commit that copes with the partly applied state (see "Deploying a fix while the site is in maintenance mode" below). This keeps all data and needs no restore.

4. Check the site, then run `/usr/bin/php8.4 $APP/artisan up` if it is still in maintenance mode.

### Deploying a fix while the site is in maintenance mode

After a failed migration the site stays in maintenance mode, and a normal deployment refuses to start ("The site is already in maintenance mode"). Once the fix is on `main` and its `tests` run has passed:

1. Check what the failed attempt left, without changing anything: `artisan migrate:status`, the tables and indexes involved, and that the `held-` backup exists (`gunzip -t` it). Do not run `artisan up`.
2. In GitHub, open **Actions → deploy → Run workflow**, choose `main`, and tick **force**. Leave it unticked for every ordinary deployment.
3. The deployment runs as usual: the same checks, snapshot, database backup, `migrate --force`, caches, health checks and the outside check. Only the maintenance-mode refusal is lifted. It still refuses an old commit or a failed `tests` run, and it still keeps the earlier snapshot rather than taking a new one.
4. A successful run brings the site up itself. If it fails, the site stays in maintenance mode and the rules in the table above apply.

The **force** option is available only when a person starts the workflow by hand. An automatic run can never set it. It does not relax the run-order check or the rollback refusal that `FORCE=1` also lifts; for the manual route below, set `ALLOW_MAINTENANCE=1` instead of `FORCE=1` to get the same narrow behaviour.

Migrations that may be re-run over a half-finished attempt should check what exists first (`Schema::hasTable`, `Schema::hasIndex`), as `2026_12_06_000001_create_supplier_applications` does.

### Go back to the previous release

One previous release is kept. This restores code only, not the database.

```bash
APP_DIR=$APP DEPLOY_DIR=$DEPLOY APP_URL=https://shop.resnetsystems.com     bash $DEPLOY/remote.sh rollback
```

For anything older, revert the commit on `main` and deploy the revert.

### Rolling back past a migration

The command above refuses if migrations were applied since the previous release. Add `FORCE=1` only after either restoring the matching database backup, or confirming the old code works with the current data.

For the release that adds product photos, stock and variants: the previous code cannot display an order marked as needing attention, shows archived products again, and ignores stock levels. It cannot add items to a cart, because it does not fill the new `line_key` column. It also lacks that release's security fixes.

## Manual deployment

Use this when GitHub Actions is unavailable. It needs Linux (or WSL) with PHP 8.4, Composer, Node.js 22, `rsync` and the deployment key. Only committed files are shipped. Run the tests first.

```bash
git switch main && git pull
composer install --no-dev --prefer-dist --optimize-autoloader
npm ci
VITE_APP_NAME=ShopMate npm run build

VPS_HOST=<host> VPS_USER=admin VPS_PORT=<port> \
SSH_KEY_FILE=~/.ssh/<key> KNOWN_HOSTS_FILE=~/.ssh/known_hosts \
    bash deploy/upload.sh
```

To deploy while the site is already in maintenance mode, add `ALLOW_MAINTENANCE=1`; this relaxes nothing else. Add `FORCE=1` only to deploy over a newer run on purpose, because it also lifts the run-order check. A forced deployment during maintenance keeps the earlier snapshot. Afterwards, run `composer install` to restore your development packages.

To redeploy the current commit from GitHub, open the `deploy` run and choose **Re-run all jobs**.
