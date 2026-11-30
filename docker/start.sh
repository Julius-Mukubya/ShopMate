#!/usr/bin/env bash
set -euo pipefail

if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
    DB_PATH="${DB_DATABASE:-/app/database/database.sqlite}"
    mkdir -p "$(dirname "$DB_PATH")"
    touch "$DB_PATH"
fi

php artisan migrate --force
# No demo accounts are seeded here. Disable any left over from earlier deploys.
if [ "${APP_ENV:-production}" = "production" ]; then
    php artisan shopmate:secure-default-accounts
fi
# A bad admin variable must not stop the site from starting.
php artisan shopmate:create-admin || true

php artisan storage:link --force
php artisan config:cache
php artisan route:cache
php artisan view:cache

exec php -S "0.0.0.0:${PORT:-10000}" -t public
