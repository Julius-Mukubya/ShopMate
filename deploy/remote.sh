#!/usr/bin/env bash
#
# Runs on the production server. See docs/DEPLOYMENT.md.
#
#   remote.sh deploy <staged-release-dir>   put an uploaded release live
#   remote.sh rollback                      restore the previous release's code
#   remote.sh cleanup                       remove abandoned uploads
#
# Never touches .env, storage/, public/storage or .git, never runs seeders or
# changes accounts, and never reverses a migration. Once a migration has been
# applied, old code is not put back automatically.

set -Eeuo pipefail
umask 022

APP_DIR="${APP_DIR:?APP_DIR is required}"
DEPLOY_DIR="${DEPLOY_DIR:?DEPLOY_DIR is required}"
APP_URL="${APP_URL:?APP_URL is required}"
PHP_BIN="${PHP_BIN:-/usr/bin/php8.4}"
RELEASE_SHA="${RELEASE_SHA:-unknown}"
RUN_NUMBER="${RUN_NUMBER:-0}"
FORCE="${FORCE:-0}"
# Only lets a deployment start while the site is already in maintenance mode
# (for recovery). Unlike FORCE it relaxes nothing else.
ALLOW_MAINTENANCE="${ALLOW_MAINTENANCE:-0}"
MIN_FREE_MB="${MIN_FREE_MB:-300}"
TMP_MB="${TMP_MB:-100}"
KEEP_BACKUPS="${KEEP_BACKUPS:-3}"
BACKUP_MAX_MB="${BACKUP_MAX_MB:-500}"
HEALTH_ATTEMPTS="${HEALTH_ATTEMPTS:-5}"
HEALTH_DELAY="${HEALTH_DELAY:-3}"
STALE_MINUTES="${STALE_MINUTES:-120}"

# Directories that mirror the release exactly: files it no longer has are removed.
MIRRORED=(app bootstrap config database resources routes vendor public/build)
# Production-only. Never written, deleted, copied into the snapshot or restored.
# Keep in step with is_protected().
PROTECTED=(--exclude='.env' --exclude='.env.*' --exclude='/.git' --exclude='/storage'
    --exclude='/public/storage' --exclude='/public/hot' --exclude='/bootstrap/cache'
    --exclude='/node_modules' --exclude='/database/*.sqlite*')

SNAPSHOT="$DEPLOY_DIR/previous"
# Paths that releases added since the snapshot, so a rollback can remove them.
ADDED="$DEPLOY_DIR/previous.added"
# Migrations applied since the snapshot was taken: a number, or "unknown".
SNAPSHOT_MIGRATIONS="$DEPLOY_DIR/previous.migrations"
BACKUPS="$DEPLOY_DIR/backups"
STATE="$DEPLOY_DIR/deployed"
# Copies of the maintenance files, for when the application cannot boot.
MAINTENANCE_COPY="$DEPLOY_DIR/maintenance"
STAGE_DIR=""
PHASE="preflight"
WAS_DOWN=0
BACKUP_FILE=""

log() { echo "[deploy $(date -u +%H:%M:%S)] $*" || true; }
fail() {
    log "ERROR: $*"
    exit 1
}
refuse() {
    log "ERROR: $*"
    return 1
}
artisan() { "$PHP_BIN" "$APP_DIR/artisan" "$@" --no-interaction; }

free_mb() { df -Pm "$1" | awk 'NR==2 {print $4}'; }

# ---------------------------------------------------------------------------
# Paths. Files are removed below APP_DIR and DEPLOY_DIR, so every path used for
# that must be exactly what it appears to be.
# ---------------------------------------------------------------------------

# Absolute, at least three levels deep, and free of '..' and symbolic links.
check_dir() { # name path
    case "$2" in
        *..* | *//*) refuse "$1 contains '..' or '//': $2" || return 1 ;;
        /*/*/?*) ;;
        *) refuse "$1 must be an absolute path at least three levels deep: $2" || return 1 ;;
    esac
    [ "$(realpath -m -- "$2")" = "$2" ] ||
        refuse "$1 is not a canonical path (symbolic link or trailing slash): $2 is $(realpath -m -- "$2")"
}

check_roots() {
    check_dir APP_DIR "$APP_DIR" || return 1
    check_dir DEPLOY_DIR "$DEPLOY_DIR" || return 1
    [ "$APP_DIR" != "${HOME:-}" ] && [ "$DEPLOY_DIR" != "${HOME:-}" ] || refuse "A home directory cannot be used" || return 1
    case "$APP_DIR/" in "$DEPLOY_DIR/"*) refuse "APP_DIR must not be inside DEPLOY_DIR" || return 1 ;; esac
    case "$DEPLOY_DIR/" in "$APP_DIR/"*) refuse "DEPLOY_DIR must not be inside APP_DIR" || return 1 ;; esac
}

# A deployment directory is only used if this script made it, or it is empty.
prepare_deploy_dir() {
    if [ -d "$DEPLOY_DIR" ] && [ ! -f "$DEPLOY_DIR/.shopmate-deploy" ] && [ -n "$(ls -A "$DEPLOY_DIR")" ]; then
        fail "$DEPLOY_DIR is not empty and was not created by this script"
    fi
    local child
    for child in incoming previous previous.new previous.added previous.migrations backups maintenance lock deploy.log deployed remote.sh; do
        [ ! -L "$DEPLOY_DIR/$child" ] || fail "$DEPLOY_DIR/$child is a symbolic link"
    done
    mkdir -p "$DEPLOY_DIR/incoming"
    chmod 700 "$DEPLOY_DIR"
    touch "$DEPLOY_DIR/.shopmate-deploy"
}

# A staged release is a real directory directly inside incoming/.
check_stage() {
    local name="${1#"$DEPLOY_DIR/incoming/"}"
    [ "$DEPLOY_DIR/incoming/$name" = "$1" ] && [[ "$name" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] &&
        [[ "$name" != *.lock ]] || refuse "Not a staged release directory: $1" || return 1
    [ -d "$1" ] && [ ! -L "$1" ] || refuse "Staged release is missing or is a symbolic link: $1" || return 1
    check_dir STAGE_DIR "$1"
}

# Must match PROTECTED. Takes a path relative to the application.
is_protected() {
    case "$1" in
        .env | .env.* | */.env | */.env.* | .git | .git/* | storage | storage/*) return 0 ;;
        public/storage | public/storage/* | public/hot | bootstrap/cache | bootstrap/cache/*) return 0 ;;
        node_modules | node_modules/* | database/*.sqlite*) return 0 ;;
    esac
    return 1
}

# Nothing that will be written to or deleted from may be reached through a link.
check_app_links() { # directory tree about to be copied into APP_DIR
    local rel
    for rel in app bootstrap bootstrap/cache config database resources routes vendor public public/build; do
        [ ! -L "$APP_DIR/$rel" ] || refuse "$APP_DIR/$rel is a symbolic link" || return 1
    done
    while IFS= read -r rel; do
        rel="${rel#./}"
        is_protected "$rel" && continue
        [ ! -L "$APP_DIR/$rel" ] || refuse "$APP_DIR/$rel is a symbolic link" || return 1
    done < <(cd "$1" && find . -mindepth 1 -type d)
}

# A release may not contain a link that leads outside itself.
check_release_links() {
    local rel
    while IFS= read -r rel; do
        case "$(realpath -m -- "$1/${rel#./}")" in
            "$1"/*) ;;
            *) refuse "The release has a link leading outside it: ${rel#./}" || return 1 ;;
        esac
    done < <(cd "$1" && find . -type l)
}

# The only recursive removal. Limited to the snapshot and staged releases.
safe_remove() {
    case "$1" in
        "$SNAPSHOT" | "$SNAPSHOT.new" | "$DEPLOY_DIR"/incoming/?*) ;;
        *) refuse "Refusing to remove $1" || return 1 ;;
    esac
    [ ! -L "$1" ] || refuse "Refusing to remove a symbolic link: $1" || return 1
    [ -e "$1" ] || return 0
    [ "$(realpath -e -- "$1")" = "$1" ] || refuse "Refusing to remove a non-canonical path: $1" || return 1
    rm -rf -- "$1"
}

# ---------------------------------------------------------------------------
# Maintenance mode and health
# ---------------------------------------------------------------------------

http_status() {
    local code
    code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "$1" 2>/dev/null)" || true
    echo "${code:-000}"
}

# Both the files Laravel reads and what the web server actually answers.
confirm_maintenance() {
    local attempt
    [ -f "$APP_DIR/storage/framework/down" ] && [ -f "$APP_DIR/storage/framework/maintenance.php" ] || return 1
    for ((attempt = 1; attempt <= HEALTH_ATTEMPTS; attempt++)); do
        [ "$(http_status "${APP_URL%/}/")" = "503" ] && return 0
        sleep "$HEALTH_DELAY"
    done
    return 1
}

enter_maintenance() {
    artisan down --render="errors::503" --retry=60 || log "artisan down failed"
    # If the application cannot boot, put back the files from an earlier "down".
    if [ ! -f "$APP_DIR/storage/framework/down" ] && [ -f "$MAINTENANCE_COPY/down" ]; then
        cp "$MAINTENANCE_COPY/down" "$MAINTENANCE_COPY/maintenance.php" "$APP_DIR/storage/framework/"
    fi
    confirm_maintenance || return 1
    mkdir -p "$MAINTENANCE_COPY" &&
        cp "$APP_DIR/storage/framework/down" "$APP_DIR/storage/framework/maintenance.php" "$MAINTENANCE_COPY/"
}

# Prints what is wrong with a page, or nothing.
page_problem() { # path expected-release
    local response code body assets asset
    response="$(curl -sS --max-time 20 -w '\n%{http_code}' "${APP_URL%/}$1" 2>/dev/null)" || true
    code="${response##*$'\n'}"
    body="${response%$'\n'*}"
    [ "$code" = "200" ] || {
        echo "$1 returned ${code:-000}"
        return
    }
    grep -q 'data-page' <<<"$body" || {
        echo "$1 is not an application page"
        return
    }
    [ -z "$2" ] || grep -qF "<meta name=\"release\" content=\"$2\">" <<<"$body" || {
        echo "$1 is not being served by release $2"
        return
    }
    assets="$(grep -oE '(src|href)="[^"]*/build/assets/[^"?]+\.(js|css)"' <<<"$body" | sed -E 's#.*/build/#build/#; s#"$##' | sort -u)" || true
    grep -q '\.js$' <<<"$assets" && grep -q '\.css$' <<<"$assets" || {
        echo "$1 does not load compiled JavaScript and CSS"
        return
    }
    while IFS= read -r asset; do
        [ -f "$APP_DIR/public/$asset" ] || {
            echo "$1 loads $asset, which is not on disk"
            return
        }
        code="$(http_status "${APP_URL%/}/$asset")"
        [ "$code" = "200" ] || {
            echo "$asset returned $code"
            return
        }
    done <<<"$assets"
}

healthy() { # expected release, empty if the code does not identify itself
    local attempt problem
    for ((attempt = 1; attempt <= HEALTH_ATTEMPTS; attempt++)); do
        problem="$(page_problem / "$1")"
        [ -n "$problem" ] || problem="$(page_problem /login "$1")"
        [ -z "$problem" ] && return 0
        log "Health check $attempt/$HEALTH_ATTEMPTS: $problem"
        sleep "$HEALTH_DELAY"
    done
    return 1
}

current_release() { cat "$APP_DIR/REVISION" 2>/dev/null || true; }

# ---------------------------------------------------------------------------
# Code: snapshot, apply, restore
# ---------------------------------------------------------------------------

# Copy a release, or the snapshot, over the application. rsync replaces files by
# rename, so the hard-linked snapshot keeps the old contents.
apply_tree() { # source [restore]
    local source="$1" dir
    local common=(-rl --checksum --chmod=D755,F644)
    # A restore also puts back the original permissions and times.
    [ "${2:-}" = "restore" ] && common=(-rlpt --checksum)
    local keep=(--exclude='.env' --exclude='.env.*')

    for dir in "${MIRRORED[@]}"; do
        [ -d "$source/$dir" ] || continue
        mkdir -p "$APP_DIR/$dir" || return 1
        case "$dir" in
            bootstrap) rsync "${common[@]}" --delete "${keep[@]}" --exclude='/cache' "$source/$dir/" "$APP_DIR/$dir/" || return 1 ;;
            database) rsync "${common[@]}" --delete "${keep[@]}" --exclude='/*.sqlite*' "$source/$dir/" "$APP_DIR/$dir/" || return 1 ;;
            *) rsync "${common[@]}" --delete "${keep[@]}" "$source/$dir/" "$APP_DIR/$dir/" || return 1 ;;
        esac
    done

    # Everything else is copied without deleting, so server-only files survive.
    local skip=()
    for dir in "${MIRRORED[@]}"; do skip+=(--exclude="/$dir/"); done
    rsync "${common[@]}" "${PROTECTED[@]}" "${skip[@]}" "$source/" "$APP_DIR/"
}

# Everything in the application except production-only paths, as hard links, so
# it covers whatever apply_tree can change and costs almost no disk space.
take_snapshot() {
    safe_remove "$SNAPSHOT.new"
    mkdir -p "$SNAPSHOT.new"
    rsync -a "${PROTECTED[@]}" --link-dest="$APP_DIR" "$APP_DIR/" "$SNAPSHOT.new/"
    safe_remove "$SNAPSHOT"
    mv "$SNAPSHOT.new" "$SNAPSHOT"
    : >"$ADDED"
}

# Note what the staged release will create that the snapshot does not have.
record_added() {
    local rel
    while IFS= read -r rel; do
        rel="${rel#./}"
        is_protected "$rel" && continue
        [ -e "$SNAPSHOT/$rel" ] || [ -L "$SNAPSHOT/$rel" ] || printf '%s\n' "$rel"
    done < <(cd "$STAGE_DIR" && find . -mindepth 1) >>"$ADDED"
    LC_ALL=C sort -u -o "$ADDED" "$ADDED"
}

# Remove only what releases added. Directories go only if they are empty.
remove_added() {
    local rel path
    [ -f "$ADDED" ] || refuse "The list of added files is missing" || return 1
    # Reverse order puts a directory's contents before the directory.
    while IFS= read -r rel; do
        case "/$rel/" in // | //* | */../*) refuse "Unsafe entry in $ADDED: $rel" || return 1 ;; esac
        is_protected "$rel" && continue
        path="$APP_DIR/$rel"
        case "$(realpath -m -- "$(dirname "$path")")/" in
            "$APP_DIR"/*) ;;
            *) refuse "$rel leads outside the application" || return 1 ;;
        esac
        if [ -L "$path" ] || [ -f "$path" ]; then
            rm -f -- "$path" || return 1
        elif [ -d "$path" ]; then
            rmdir -- "$path" 2>/dev/null || true
        fi
    done < <(LC_ALL=C sort -r "$ADDED")
}

# Compiled caches belong to one version of the code, so they are rebuilt.
rebuild_caches() {
    rm -f "$APP_DIR"/bootstrap/cache/*.php &&
        artisan package:discover &&
        artisan config:cache &&
        artisan route:cache &&
        artisan view:cache &&
        artisan event:cache
}

restore_snapshot() {
    [ -d "$SNAPSHOT/vendor" ] || refuse "There is no complete snapshot" || return 1
    check_app_links "$SNAPSHOT" || return 1
    enter_maintenance || refuse "Maintenance mode could not be confirmed, so nothing was restored" || return 1
    remove_added && apply_tree "$SNAPSHOT" restore && rebuild_caches && artisan up
}

# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------

# Run PHP with the application booted, to ask it about its own database.
laravel_php() {
    local code="$1"
    shift
    (cd "$APP_DIR" && "$PHP_BIN" -r 'require "vendor/autoload.php";
        $app = require "bootstrap/app.php";
        $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
        '"$code" "$@")
}

migration_count() {
    laravel_php 'echo Illuminate\Support\Facades\DB::table("migrations")->count();'
}

database_mb() {
    laravel_php 'echo (int) ceil(Illuminate\Support\Facades\DB::selectOne(
        "select coalesce(sum(data_length + index_length), 0) as bytes
         from information_schema.tables where table_schema = database()")->bytes / 1048576);'
}

old_code_is_safe() { [ "$(cat "$SNAPSHOT_MIGRATIONS" 2>/dev/null)" = "0" ]; }

# Everything a deployment may still write, on top of the reserve. The snapshot is
# hard links, so it costs almost nothing now; the space it holds on to is the old
# copies of changed files, which are already counted as used. TMP_MB covers its
# directory entries, rsync's temporary copies, compiled caches and logs.
required_mb() {
    local release="$1" database="$2"
    # release copied into place + database backup + a migration rebuilding tables
    echo $((release + database + database + TMP_MB + MIN_FREE_MB))
}

# Keep at most $1 backups and at most BACKUP_MAX_MB in total. The newest one is
# always kept, however large.
prune_backups() {
    local keep="$1" index=0 total=0 file
    while IFS= read -r file; do
        total=$((total + $(du -k "$file" | cut -f1)))
        if [ "$index" -ge "$keep" ] || { [ "$index" -gt 0 ] && [ "$total" -gt $((BACKUP_MAX_MB * 1024)) ]; }; then
            rm -f -- "$file"
        fi
        index=$((index + 1))
    done < <(find "$BACKUPS" -maxdepth 1 -name 'db-*.sql.gz' | sort -r)
}

backup_database() {
    mkdir -p "$BACKUPS"
    chmod 700 "$BACKUPS"
    # Left behind only if an earlier run was killed.
    rm -f "$DEPLOY_DIR"/.db-* "$BACKUPS"/*.partial

    # Make room first, so old backups never stop a new one from fitting.
    prune_backups "$((KEEP_BACKUPS > 1 ? KEEP_BACKUPS - 1 : 1))"

    local size free
    size="$(database_mb)" || return 1
    free="$(free_mb "$BACKUPS")"
    if [ "$free" -lt $((size + MIN_FREE_MB)) ]; then
        log "Not enough space to back up a ${size} MB database: ${free} MB free"
        return 1
    fi

    local credentials database dumper file
    credentials="$(mktemp "$DEPLOY_DIR/.db-XXXXXX")" || return 1
    # shellcheck disable=SC2064
    trap "rm -f '$credentials'" RETURN

    # Read the connection from Laravel itself, so the password is never put on a
    # command line or printed.
    database="$(laravel_php '
        $c = Illuminate\Support\Facades\DB::connection()->getConfig();
        if (! in_array($c["driver"] ?? "", ["mariadb", "mysql"], true)) {
            fwrite(STDERR, "The database connection is not MariaDB or MySQL.\n");
            exit(1);
        }
        $quote = fn ($v) => "\"".addcslashes((string) $v, "\\\"")."\"";
        $lines = ["[client]", "user=".$quote($c["username"]), "password=".$quote($c["password"])];
        if (! empty($c["unix_socket"])) {
            $lines[] = "socket=".$quote($c["unix_socket"]);
        } else {
            $lines[] = "host=".$quote(is_array($c["host"] ?? null) ? $c["host"][0] : $c["host"]);
            $lines[] = "port=".(int) $c["port"];
        }
        file_put_contents($argv[1], implode("\n", $lines)."\n");
        echo $c["database"];
    ' "$credentials")" || return 1
    [ -n "$database" ] || return 1

    dumper="$(command -v mariadb-dump || command -v mysqldump)" || return 1
    file="$BACKUPS/db-$(date -u +%Y%m%d-%H%M%S)-${RELEASE_SHA:0:12}.sql.gz"

    (
        umask 077
        "$dumper" --defaults-extra-file="$credentials" --single-transaction --quick \
            --routines --triggers --no-tablespaces "$database" | gzip >"$file.partial"
    ) || {
        rm -f "$file.partial"
        return 1
    }
    # A dump that ended early has no completion line.
    gzip -dc "$file.partial" | tail -n 5 | grep -q 'Dump completed' || {
        rm -f "$file.partial"
        return 1
    }
    mv "$file.partial" "$file" || return 1
    BACKUP_FILE="$file"
    log "Database backup written to $file"

    prune_backups "$KEEP_BACKUPS"
}

# The backup taken before a failed migration is the last clean copy, so retries
# must not rotate it away. Only one is ever held.
hold_backup() {
    [ -n "$BACKUP_FILE" ] || return 0
    [ -z "$(find "$BACKUPS" -maxdepth 1 -name 'held-*.sql.gz')" ] || return 0
    mv "$BACKUP_FILE" "$BACKUPS/held-$(basename "$BACKUP_FILE")" &&
        log "Kept the pre-migration backup as $BACKUPS/held-$(basename "$BACKUP_FILE")"
}

release_held_backups() {
    local file name
    for file in "$BACKUPS"/held-*.sql.gz; do
        [ -f "$file" ] || continue
        name="$(basename "$file")"
        mv "$file" "$BACKUPS/${name#held-}"
    done
    prune_backups "$KEEP_BACKUPS"
}

# ---------------------------------------------------------------------------
# Commands
# ---------------------------------------------------------------------------

# Run only while holding the deployment lock. Each upload also has its own lock,
# held shared while it is being sent and exclusively by the deployment waiting to
# use it, so a release in use is never removed.
clean_incoming() {
    local entry lock reference
    for entry in "$DEPLOY_DIR"/incoming/*; do
        [ -d "$entry" ] && [ ! -L "$entry" ] || continue
        lock="$entry.lock"
        [ ! -L "$lock" ] || continue
        reference="$lock"
        [ -f "$reference" ] || reference="$entry"
        [ -n "$(find "$reference" -maxdepth 0 -mmin "+$STALE_MINUTES")" ] || continue
        (
            flock -n 7 || exit 0
            log "Removing abandoned upload $(basename "$entry")"
            safe_remove "$entry" && rm -f -- "$lock"
        ) 7>>"$lock"
    done
}

on_exit() {
    local status=$?
    trap - EXIT
    set +e

    if [ "$status" -ne 0 ]; then
        case "$PHASE" in
            preflight)
                log "Failed before anything was changed."
                ;;
            maintenance)
                if [ "$WAS_DOWN" = "1" ]; then
                    log "Failed before any file was changed. The site was already in maintenance mode and stays there."
                else
                    log "Failed before any file was changed. Bringing the site back up."
                    artisan up
                fi
                ;;
            applying | migrated)
                if old_code_is_safe; then
                    log "Deployment failed. No migration was applied, so the previous code is being restored."
                    if restore_snapshot; then
                        release_held_backups
                        log "Previous code restored and the site is up."
                        healthy "$(current_release)" || log "WARNING: the restored site is not passing health checks."
                    else
                        enter_maintenance || log "WARNING: maintenance mode is NOT confirmed. Check the site now."
                        log "RESTORE FAILED. See docs/DEPLOYMENT.md."
                    fi
                else
                    enter_maintenance || log "WARNING: maintenance mode is NOT confirmed. Check the site now."
                    log "Deployment failed AFTER database migrations were applied. The old code was NOT"
                    log "restored, and the site is left in maintenance mode. See docs/DEPLOYMENT.md."
                fi
                ;;
            migrating)
                log "A MIGRATION FAILED. The database may be partly migrated, so the site is left"
                log "in maintenance mode. Follow 'A migration failed' in docs/DEPLOYMENT.md."
                log "The backup from just before it is $BACKUPS/held-*.sql.gz"
                ;;
        esac
    fi

    # STAGE_DIR is only ever set after check_stage accepted it.
    safe_remove "$STAGE_DIR" && rm -f -- "$STAGE_DIR.lock"
    exit "$status"
}

deploy() {
    STAGE_DIR="$1"
    trap on_exit EXIT

    local file
    for file in "$STAGE_DIR/artisan" "$STAGE_DIR/vendor/autoload.php" "$STAGE_DIR/public/build/manifest.json" \
        "$STAGE_DIR/REVISION" "$APP_DIR/artisan" "$APP_DIR/.env"; do
        [ -f "$file" ] || fail "Missing $file"
    done
    [ "$(cat "$STAGE_DIR/REVISION")" = "$RELEASE_SHA" ] || fail "The staged release is not $RELEASE_SHA"
    for file in rsync curl gzip flock realpath; do
        command -v "$file" >/dev/null || fail "$file is not installed"
    done
    command -v mariadb-dump >/dev/null || command -v mysqldump >/dev/null || fail "No database dump tool found"
    "$PHP_BIN" -r 'exit(PHP_VERSION_ID >= 80401 ? 0 : 1);' || fail "$PHP_BIN is older than PHP 8.4.1"
    "$PHP_BIN" -r 'exit(extension_loaded("gd") && function_exists("imagewebp") && extension_loaded("exif") ? 0 : 1);' ||
        log "WARNING: PHP is missing gd (with WebP) or exif. Product photo uploads will not work."
    check_release_links "$STAGE_DIR" || fail "Unsafe release"
    check_app_links "$STAGE_DIR" || fail "Unsafe application directory"

    if [ -f "$STATE" ] && [ "$FORCE" != "1" ] && [ "$RUN_NUMBER" != "0" ]; then
        local last
        last="$(awk '{print $1}' "$STATE")"
        [ "$RUN_NUMBER" -ge "$last" ] || fail "Run $RUN_NUMBER is older than deployed run $last"
    fi

    if [ -f "$APP_DIR/storage/framework/down" ]; then
        WAS_DOWN=1
        [ "$FORCE" = "1" ] || [ "$ALLOW_MAINTENANCE" = "1" ] ||
            fail "The site is already in maintenance mode. Resolve that first, or deploy with the force option (ALLOW_MAINTENANCE=1)."
    fi

    [ "$(stat -c %d "$APP_DIR")" = "$(stat -c %d "$DEPLOY_DIR")" ] ||
        fail "APP_DIR and DEPLOY_DIR must be on the same filesystem"

    local release database need free
    release="$(du -sm "$STAGE_DIR" | cut -f1)"
    database="$(database_mb)" || fail "Could not measure the database"
    need="$(required_mb "$release" "$database")"
    free="$(free_mb "$APP_DIR")"
    log "Disk: ${free} MB free, ${need} MB required (release ${release}, backup ${database}," \
        "migrations ${database}, temporary ${TMP_MB}, reserve ${MIN_FREE_MB})"
    [ "$free" -ge "$need" ] || fail "Not enough disk space"
    [ "$(http_status "${APP_URL%/}/login")" != "000" ] || fail "This server cannot reach $APP_URL"

    # A site that is up has no failed migration waiting for its backup.
    if [ "$WAS_DOWN" = "0" ] && [ -d "$BACKUPS" ]; then
        release_held_backups
    fi

    log "Deploying $RELEASE_SHA"
    # While the site is down after a failure, the current code is not a good
    # release, so the earlier snapshot is the one worth keeping.
    if [ "$WAS_DOWN" = "1" ] && [ -d "$SNAPSHOT/vendor" ]; then
        log "Keeping the existing snapshot"
    else
        take_snapshot
        echo 0 >"$SNAPSHOT_MIGRATIONS"
    fi
    record_added
    # Kept outside the application: a rollback may remove the copy inside it.
    if [ -f "$STAGE_DIR/deploy/remote.sh" ]; then
        cp "$STAGE_DIR/deploy/remote.sh" "$DEPLOY_DIR/remote.sh"
    fi

    PHASE="maintenance"
    enter_maintenance || fail "Maintenance mode could not be confirmed, so nothing was changed"
    backup_database || fail "Database backup failed"
    # The backup is written; room is still needed for everything after it.
    [ "$(free_mb "$APP_DIR")" -ge $((need - database)) ] || fail "Not enough disk space left after the backup"
    confirm_maintenance || fail "The site left maintenance mode before any file was changed"

    PHASE="applying"
    apply_tree "$STAGE_DIR"
    mkdir -p "$APP_DIR/bootstrap/cache"
    rm -f "$APP_DIR"/bootstrap/cache/*.php
    artisan package:discover

    local before after earlier
    before="$(migration_count)"
    earlier="$(cat "$SNAPSHOT_MIGRATIONS" 2>/dev/null || echo unknown)"
    confirm_maintenance || fail "The site left maintenance mode, so no migration was run"
    # Set aside before migrating, not after a failure: if this process is killed
    # or the server restarts, later runs must still not rotate the backup away.
    hold_backup
    PHASE="migrating"
    echo unknown >"$SNAPSHOT_MIGRATIONS"
    artisan migrate --force

    PHASE="migrated"
    after="$(migration_count)"
    if [[ "$earlier" =~ ^[0-9]+$ ]]; then
        echo $((earlier + after - before)) >"$SNAPSHOT_MIGRATIONS"
    fi
    log "Migrations applied: $((after - before))"
    [ -e "$APP_DIR/public/storage" ] || artisan storage:link
    rebuild_caches
    artisan queue:restart
    artisan up

    healthy "$RELEASE_SHA" || fail "The new release did not pass health checks"

    PHASE="done"
    release_held_backups
    # A manual deployment keeps the recorded run number.
    local number="$RUN_NUMBER"
    if [ "$number" = "0" ] && [ -f "$STATE" ]; then number="$(awk '{print $1}' "$STATE")"; fi
    echo "$number $RELEASE_SHA" >"$STATE"
    log "Deployed $RELEASE_SHA"
}

rollback() {
    [ -f "$APP_DIR/artisan" ] && [ -f "$APP_DIR/.env" ] || fail "$APP_DIR is not the application directory"
    [ -d "$SNAPSHOT/vendor" ] || fail "There is no previous release to restore"
    if ! old_code_is_safe && [ "$FORCE" != "1" ]; then
        fail "Migrations were applied since the previous release, so its code may not work with this
database. Read 'Rolling back past a migration' in docs/DEPLOYMENT.md before using FORCE=1."
    fi
    restore_snapshot || fail "Restore failed. The site may be in maintenance mode."
    log "Previous code restored. Database migrations were NOT reversed."
    healthy "$(current_release)" || fail "The restored site is not passing health checks"
}

main() {
    check_roots || exit 1
    prepare_deploy_dir

    # Keep the log from growing without limit.
    if [ -f "$DEPLOY_DIR/deploy.log" ] && [ "$(du -k "$DEPLOY_DIR/deploy.log" | cut -f1)" -gt 5120 ]; then
        mv -f "$DEPLOY_DIR/deploy.log" "$DEPLOY_DIR/deploy.log.1"
    fi

    # Finish the job even if the SSH connection drops, and keep a log.
    trap '' HUP PIPE
    exec > >(tee -ip -a "$DEPLOY_DIR/deploy.log") 2>&1

    local command="${1:-}"
    case "$command" in
        deploy)
            check_stage "${2:-}" || exit 1
            # Claimed before waiting for the deployment lock, so that whoever
            # holds that lock cannot clean this release away.
            [ ! -L "$2.lock" ] || fail "$2.lock is a symbolic link"
            exec 8>>"$2.lock"
            flock -w 60 8 || fail "The staged release is in use"
            touch "$2.lock"
            ;;
        rollback | cleanup) ;;
        *) fail "Usage: remote.sh deploy <staged-release-dir> | rollback | cleanup" ;;
    esac

    exec 9>>"$DEPLOY_DIR/lock"
    flock -w "${LOCK_WAIT:-600}" 9 || fail "Another deployment holds the lock"

    case "$command" in
        deploy) deploy "$2" ;;
        rollback) rollback ;;
        cleanup) clean_incoming ;;
    esac
}

# One line, so that nothing more is read when the script arrives on stdin.
main "$@"; exit
