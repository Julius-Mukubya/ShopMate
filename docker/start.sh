#!/usr/bin/env bash
set -euo pipefail

if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
    DB_PATH="${DB_DATABASE:-/app/database/database.sqlite}"
    mkdir -p "$(dirname "$DB_PATH")"
    touch "$DB_PATH"
fi

php artisan migrate --force
php artisan db:seed --class=RoleUsersSeeder --force
php artisan db:seed --class=FeaturedProductSeeder --force

php artisan config:cache
php artisan route:cache
php artisan view:cache

exec php -S "0.0.0.0:${PORT:-10000}" -t public
