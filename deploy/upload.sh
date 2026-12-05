#!/usr/bin/env bash
#
# Packages the checked-out commit with its built dependencies, uploads it and
# runs deploy/remote.sh on the server. Used by GitHub Actions and for manual
# deployments. See docs/DEPLOYMENT.md.
#
# Before running: composer install --no-dev, npm ci, npm run build.

set -Eeuo pipefail

: "${VPS_HOST:?}" "${VPS_USER:?}" "${VPS_PORT:?}" "${SSH_KEY_FILE:?}" "${KNOWN_HOSTS_FILE:?}"

APP_DIR="${APP_DIR:-/home/admin/web/shop.resnetsystems.com/private/shopmate}"
DEPLOY_DIR="${DEPLOY_DIR:-/home/admin/web/shop.resnetsystems.com/private/shopmate-deploy}"
APP_URL="${APP_URL:-https://shop.resnetsystems.com}"
PHP_BIN="${PHP_BIN:-/usr/bin/php8.4}"
RUN_NUMBER="${RUN_NUMBER:-0}"
RUN_ID="${RUN_ID:-manual-$(date -u +%Y%m%d%H%M%S)}"
FORCE="${FORCE:-0}"
# Recovery only: lets a deployment start while the site is in maintenance mode.
ALLOW_MAINTENANCE="${ALLOW_MAINTENANCE:-0}"
MIN_FREE_MB="${MIN_FREE_MB:-300}"
TMP_MB="${TMP_MB:-100}"
ALLOW_OUTDATED="${ALLOW_OUTDATED:-0}"
# Exit status meaning "main has moved on; nothing was deployed".
SUPERSEDED=75

# Old uploads are removed below DEPLOY_DIR, so it must be a specific directory.
case "$DEPLOY_DIR" in
    *..* | *//*) echo "Unsafe DEPLOY_DIR: $DEPLOY_DIR" >&2; exit 1 ;;
    /*/*/?*) ;;
    *) echo "Unsafe DEPLOY_DIR: $DEPLOY_DIR" >&2; exit 1 ;;
esac

cd "$(git rev-parse --show-toplevel)"

[ -f vendor/autoload.php ] || { echo "Run composer install --no-dev first." >&2; exit 1; }
[ ! -d vendor/phpunit ] || { echo "vendor/ has development packages. Run composer install --no-dev." >&2; exit 1; }
[ -f public/build/manifest.json ] || { echo "Run npm run build first." >&2; exit 1; }

RELEASE_SHA="$(git rev-parse HEAD)"
PACKAGE="$(mktemp -d)"
trap 'rm -rf "$PACKAGE"' EXIT

# Committed files only, so no local .env or stray file can be shipped.
git archive HEAD -- . ':(exclude)tests' ':(exclude).github' | tar -x -C "$PACKAGE"
cp -a vendor "$PACKAGE/vendor"
mkdir -p "$PACKAGE/public"
cp -a public/build "$PACKAGE/public/build"
# The application shows this in its pages, so the live release can be verified.
echo "$RELEASE_SHA" >"$PACKAGE/REVISION"

SSH_OPTIONS=(-i "$SSH_KEY_FILE" -p "$VPS_PORT" -o BatchMode=yes -o IdentitiesOnly=yes
    -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$KNOWN_HOSTS_FILE"
    -o ServerAliveInterval=30 -o ConnectTimeout=20)
remote() { ssh "${SSH_OPTIONS[@]}" "$VPS_USER@$VPS_HOST" "$@"; }

STAGE="$DEPLOY_DIR/incoming/$RUN_ID"
PACKAGE_MB="$(du -sm "$PACKAGE" | cut -f1)"
# At most: the uploaded copy, then the copy put into place. The server checks
# again, adding room for the database backup and migrations.
NEEDED_MB=$((PACKAGE_MB * 2 + TMP_MB + MIN_FREE_MB))
SETTINGS="APP_DIR='$APP_DIR' DEPLOY_DIR='$DEPLOY_DIR' APP_URL='$APP_URL' PHP_BIN='$PHP_BIN'"

latest_main() {
    if [ -n "${GITHUB_REPOSITORY:-}" ] && [ -n "${GH_TOKEN:-}" ]; then
        gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha
    else
        git ls-remote --exit-code origin refs/heads/main | cut -f1
    fi
}

require_latest() {
    [ "$ALLOW_OUTDATED" = "1" ] && return 0
    local newest
    newest="$(latest_main)" || { echo "Could not read the latest commit on main." >&2; exit 1; }
    [[ "$newest" =~ ^[0-9a-f]{40}$ ]] || { echo "Unexpected answer for main: $newest" >&2; exit 1; }
    if [ "$newest" != "$RELEASE_SHA" ]; then
        echo "Not deploying $RELEASE_SHA: main is now $newest."
        exit "$SUPERSEDED"
    fi
}

echo "Release ${RELEASE_SHA:0:12}: ${PACKAGE_MB} MB. The server needs ${NEEDED_MB} MB free."
require_latest

# Abandoned uploads are cleared by the server script itself, under the
# deployment lock, before space is measured.
remote "$SETTINGS bash -s -- cleanup" <deploy/remote.sh

remote "set -e
    free=\$(df -Pm '$APP_DIR' | awk 'NR==2 {print \$4}')
    echo \"Free on server: \$free MB\"
    [ \"\$free\" -ge $NEEDED_MB ] || { echo 'Not enough disk space.' >&2; exit 1; }
    mkdir -p '$STAGE'
    touch '$STAGE.lock'"

require_latest

# --link-dest: files identical to the live ones are hard-linked on the server,
# not uploaded and not duplicated. The shared lock keeps cleanup away while the
# release is being sent.
rsync -rlz --checksum --chmod=D755,F644 --link-dest="$APP_DIR" \
    --rsync-path="flock -s '$STAGE.lock' rsync" \
    --exclude='.env' --exclude='.env.*' --exclude='/storage/' --exclude='/public/storage' \
    --exclude='/public/hot' --exclude='/bootstrap/cache/*.php' --exclude='*.sqlite*' \
    -e "ssh ${SSH_OPTIONS[*]}" \
    "$PACKAGE/" "$VPS_USER@$VPS_HOST:$STAGE/"

# Uploading takes time, so check once more before going live.
require_latest

remote "$SETTINGS RELEASE_SHA='$RELEASE_SHA' RUN_NUMBER='$RUN_NUMBER' FORCE='$FORCE' ALLOW_MAINTENANCE='$ALLOW_MAINTENANCE' \
    MIN_FREE_MB='$MIN_FREE_MB' TMP_MB='$TMP_MB' bash '$STAGE/deploy/remote.sh' deploy '$STAGE'"
