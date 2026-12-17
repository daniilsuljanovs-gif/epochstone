# Epochstone

Browser game site: Laravel 13 + Inertia + React + Vite + Tailwind. The game runs on the `/play` page (TypeScript, source in `resources/js/game`). Site-specific settings (name, company details, packages, prices, blocked countries, payment descriptor) live in `site.config.php`; page texts live in `content/`.

Company details are placeholders (`COMPANY NAME`, `COMPANY ADDRESS`, `COMPANY NUMBER`). Payments use the `demo` driver; a real provider driver with a hosted payment page is to be added.

## Requirements

PHP 8.3+, Composer, Node 22+, SQLite (development) or MySQL (production).

## Run locally

```bash
cp .env.example .env
composer install
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
npm ci
npm run build      # or: npm run dev
php artisan serve
```

## Tests

```bash
php artisan test
npm run test:e2e
```
