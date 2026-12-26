FROM php:8.2-fpm

# 1. Install system dependencies + Nginx
RUN apt-get update && apt-get install -y \
    git \
    curl \
    libpng-dev \
    libonig-dev \
    libxml2-dev \
    libzip-dev \
    zip \
    unzip \
    libpq-dev \
    nginx

# 2. Install PHP extensions
RUN docker-php-ext-install pdo_mysql mbstring exif pcntl bcmath gd zip

# Allow photo uploads (PHP's default limit is 2MB; the API accepts up to 5MB per image)
RUN printf "upload_max_filesize=10M\npost_max_size=12M\n" > /usr/local/etc/php/conf.d/uploads.ini

# 3. Get latest Composer
COPY --from=composer:latest /usr/bin/composer /usr/bin/composer

# 4. Set working directory
WORKDIR /var/www

# 5. Copy your code
COPY . /var/www

# 6. Install Laravel dependencies
# We use --no-dev for production speed
RUN composer install --no-interaction --optimize-autoloader --no-dev

# 7. Setup Nginx (Make sure you have a 'nginx.conf' in your repo)
COPY ./nginx.conf /etc/nginx/sites-available/default

# 8. Fix Permissions (Crucial for Laravel!)
RUN chown -R www-data:www-data /var/www/storage /var/www/bootstrap/cache

EXPOSE 80

# 9. Start PHP and Nginx together
CMD service nginx start && php-fpm
