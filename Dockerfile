# === Stage 1: Build PHP & Composer Dependencies ===
FROM php:8.3-fpm-alpine AS backend-builder

WORKDIR /var/www/html

# Install required system extensions for Laravel
RUN apk add --no-cache \
    libpng-dev \
    libjpeg-turbo-dev \
    freetype-dev \
    zip \
    libzip-dev \
    unzip \
    git \
    bash \
    oniguruma-dev \
    libxml2-dev

# Configure and install PHP extensions
RUN docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install pdo_mysql mbstring zip ex pdo pcntl gd bcmath opcache

# Copy Composer from the official image
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Copy application files
COPY . .

# Run production-optimized Composer install
RUN composer install --no-dev --optimize-autoloader --no-interaction

# === Stage 2: Build Frontend Assets ===
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# === Stage 3: Final Production Image ===
FROM php:8.3-fpm-alpine

WORKDIR /var/www/html

# Install runtime dependencies only
RUN apk add --no-cache libpng libjpeg-turbo freetype libzip zip unzip nginx supervisor

# Copy PHP extensions from the backend-builder stage
COPY --from=backend-builder /usr/local/lib/php/extensions /usr/local/lib/php/extensions
COPY --from=backend-builder /usr/local/etc/php/conf.d /usr/local/etc/php/conf.d

# Copy vendor and application source code
COPY --from=backend-builder /var/www/html /var/www/html
COPY --from=frontend-builder /app/public/build /var/www/html/public/build

# Set proper ownership and permissions for Laravel directories
RUN chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache \
    && chmod -R 775 /var/www/html/storage /var/www/html/bootstrap/cache

# Copy configuration files
COPY ./docker/nginx.conf /etc/nginx/nginx.conf
COPY ./docker/supervisord.conf /etc/supervisor/conf.d/supervisord.conf

EXPOSE 80

CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/conf.d/supervisord.conf"]
