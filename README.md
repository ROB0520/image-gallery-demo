# Image Gallery — PHP 8

Single-file vanilla PHP application — no framework, no dependencies.

## Stack

- **Language:** PHP 8.2+
- **Server:** PHP built-in development server
- **Storage:** MySQL (primary) / `data/images.json` (fallback)
- **Database:** PDO MySQL driver

## Getting Started

```bash
# Start the development server
php -S localhost:3000 index.php
```

Open http://localhost:3000

### Docker (recommended for MySQL)

```bash
docker compose up -d
# Runs on port 3000
```

## Architecture

- **Single file** — `index.php` contains the entire application (routing, API, HTML templates, database access, JSON store)
- **Routes are inferred from the request path** — `/`, `/upload`, `/view/{id}`, `/api/*`
- **Image uploads** handled via `$_FILES` and `move_uploaded_file()`
- **Image dimensions** extracted via PHP's `getimagesize()`
- **Styling** — Tailwind CSS v4 via CDN (`@tailwindcss/browser`)
- **Flash messages** use server-side session storage (`$_SESSION['flash']`) for clean URLs without query parameters

### Notable Patterns

- UUIDs generated with `bin2hex(random_bytes(12))`
- JSON store at `data/images.json` — identical schema to all other stacks
- Directory traversal protection for uploads serving
- `.htaccess` included for Apache/mod_rewrite support (allows clean URLs when deploying with Docker/Apache; the built-in PHP dev server routes all requests through `index.php` automatically)

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4` | MySQL connection |
| `APP_ENV` | `production` | Set to `development` for dev mode badge |
| `APP_NAME` | `Gallery` | Site title |
| `UPLOAD_MAX_SIZE` | `16M` | Max upload size |
