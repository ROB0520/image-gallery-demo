# Image Gallery — Multi-Framework Demo

A feature-complete image gallery application implemented in **8 different frameworks/stacks**, sharing the same API contracts, database schema, UI patterns, and brand identity.

Each implementation lives on its own **git branch** so you can inspect, compare, or deploy any one in isolation.

---

## Branches

| Branch | Framework | Stack |
|--------|-----------|-------|
| `vite` | **Vite + React** | React SPA + Express API backend |
| `nextjs` | **Next.js** | App Router, React Server Components |
| `tanstack-start` | **TanStack Start** | React Router + Nitro server |
| `astro-react` | **Astro + React** | SSR with React interactive islands |
| `express` | **Express** | EJS templates + vanilla JS (no SPA) |
| `php` | **PHP 8** | Single-file vanilla PHP |
| `django` | **Django** | Python MVC with ORM |
| `laravel` | **Laravel** | PHP MVC framework |

---

## Shared Architecture

Every implementation follows the same architecture:

```
┌─────────────────────────────────────────────┐
│  Frontend: Gallery · Upload · View          │
├─────────────────────────────────────────────┤
│  API Layer: /api/images · /api/config · …   │
├─────────────────────────────────────────────┤
│  Backend: MySQL (primary) + JSON fallback   │
└─────────────────────────────────────────────┘
```

### API Endpoints (identical across all branches)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/config` | App name, environment, DB status |
| `GET` | `/api/stats` | Image count + total file size |
| `GET` | `/api/images` | List all images (newest first) |
| `POST` | `/api/images` | Upload image (multipart/form-data) |
| `GET` | `/api/images/:id` | Get single image |
| `PUT` | `/api/images/:id` | Update description |
| `DELETE` | `/api/images/:id` | Delete image + file |
| `GET` | `/api/uploads/*` | Serve uploaded files |

### Database Schema

```sql
CREATE TABLE images (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  filename      VARCHAR(255) NOT NULL UNIQUE,       -- "2026/07/uuid.ext"
  original_name VARCHAR(255) NOT NULL,
  description   TEXT NULL,
  mime_type     VARCHAR(127) NOT NULL DEFAULT 'image/jpeg',
  file_size     INT UNSIGNED NOT NULL DEFAULT 0,
  width         INT UNSIGNED NULL,
  height        INT UNSIGNED NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

When MySQL is unavailable, all implementations transparently fall back to a JSON file store at `data/images.json`.

### Brand Colors (Tailwind CSS v4 `@theme`)

```css
@theme {
  --color-brand-50: #eef2ff;
  --color-brand-100: #e0e7ff;
  --color-brand-500: #4f46e5;
  --color-brand-600: #4338ca;
  --color-brand-700: #3730a3;
  --color-brand-800: #1e1b4b;
}
```

### Image Storage

Uploaded images are stored at `uploads/YYYY/MM/uuid.ext` (date-based directory structure). The `filename` field in the database/JSON store holds the relative path (e.g., `2026/07/a120ffb8-...png`).

### Page Routes

| Route | Page | Description |
|-------|------|-------------|
| `/` | Gallery | Image grid with delete |
| `/upload` | Upload | File upload form |
| `/view/:id` | View | Image detail + edit description |

---

## Getting Started

Each branch is a self-contained project. Switch to a branch and follow its instructions.

```bash
# Example: run the Next.js version
git checkout nextjs
cd nextjs
npm install
npm run dev
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4` | MySQL connection string |
| `APP_ENV` | `production` | `development` shows "Dev mode" badge |
| `APP_NAME` | `Gallery` | Site title in header/footer |
| `UPLOAD_MAX_SIZE` | `16M` | Max upload file size |
| `PORT` | `3001` (varies per framework) | Server port |

> **No MySQL?** No problem. Every implementation gracefully degrades to JSON file storage. Just start the server and it works.

### Quick Start (no database)

```bash
git checkout express
cd express
npm install
npm run build:css   # compile Tailwind CSS
npm run dev         # starts on port 3001
# Open http://localhost:3001
```

---

## Key Implementation Details

- **File uploads** — `multipart/form-data` with `image` and `description` fields
- **File validation** — MIME type check (JPEG, PNG, GIF, WebP) + size enforcement
- **Image dimensions** — Extracted via `image-size` (JS stacks) or `getimagesize`/PIL (PHP/Python)
- **Image serving** — Directory traversal protection, correct MIME type, `Cache-Control: immutable`
- **UUID filenames** — `randomUUID()` (JS), `uuid4()` (Python), `bin2hex(random_bytes(12))` (PHP)
- **Date-based storage** — `uploads/YYYY/MM/uuid.ext`
- **Flash messages** — URL search params (`?success=` / `?error=`), auto-dismiss after 5 seconds


---

## License

MIT — free for learning, experimentation, and production use.
