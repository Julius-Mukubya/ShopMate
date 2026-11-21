FROM php:8.4-cli

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    curl \
    unzip \
    libzip-dev \
    libsqlite3-dev \
    libpq-dev \
    libicu-dev \
    libonig-dev \
    libxml2-dev \
    && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && docker-php-ext-install pdo_sqlite pdo_pgsql mbstring xml bcmath intl zip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

COPY composer.json composer.lock ./
RUN composer install --no-dev --optimize-autoloader --no-interaction --no-scripts

COPY package.json package-lock.json ./
RUN npm install

COPY . .

RUN rm -f public/hot \
    && php artisan package:discover --ansi \
    && npm run build \
    && chmod +x /app/docker/start.sh

EXPOSE 10000

CMD ["/app/docker/start.sh"]
