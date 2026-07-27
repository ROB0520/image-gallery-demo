FROM php:8.2-apache

RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

RUN set -eux; \
  apt-get update; \
  apt-get install -y --no-install-recommends default-mysql-client ca-certificates curl unzip git; \
  curl -sSLf https://github.com/mlocati/docker-php-extension-installer/releases/latest/download/install-php-extensions \
    -o /usr/local/bin/install-php-extensions; \
  chmod +x /usr/local/bin/install-php-extensions; \
  rm -rf /var/lib/apt/lists/*

WORKDIR /var/www/html

COPY php.ini /usr/local/etc/php/conf.d/zz-custom.ini

RUN set -eux; \
  install-php-extensions gd pdo pdo_mysql mysqli mbstring exif calendar bcmath pcntl zip

RUN a2enmod rewrite

COPY . /var/www/html
RUN mkdir -p data uploads && chown -R www-data:www-data /var/www/html
USER www-data