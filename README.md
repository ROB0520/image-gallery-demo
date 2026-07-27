# Image Gallery — Astro + React

Hybrid SSR application using Astro with React interactive islands.

## Stack

- **Framework:** Astro 7 (SSR) + React 19
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Server:** `@astrojs/node` (standalone mode)
- **Database:** MySQL (primary) / `data/images.json` (fallback)
- **Libraries:** mysql2, image-size

## Getting Started

```bash
npm install
npm run dev        # starts on port 3000
```

Open http://localhost:3000

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |

## Architecture

- **SSR pages** (`src/pages/index.astro`, `upload.astro`, `view/[id].astro`) — server-rendered HTML
- **React islands** (`src/components/`) — client-hydrated interactive components:
  - `FlashMessage.tsx` — reads `?success=`/`?error=` from URL, auto-dismiss
  - `UploadForm.tsx` — file upload with FormData
  - `GalleryGrid.tsx` — gallery with delete
  - `ImageViewer.tsx` — image detail with edit/delete
- **API endpoints** at `src/pages/api/` — Astro endpoint files for images CRUD, config, stats, and uploads serving
- **Data layer** (`src/lib/config.ts`, `db.ts`, `store.ts`) — shared across all stacks
- **DB initialization** via `astro:server:setup` integration hook in `astro.config.mjs`

### Key Patterns

- Astro components use `class` (HTML), not `className` (React)
- React islands use `client:load` directive for immediate hydration
- Static layout shell (Header, Footer, StatsBar, DbOfflineBanner) — zero client JS
- Only interactive components ship JavaScript to the browser

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4` | MySQL connection |
| `APP_ENV` | `production` | Set to `development` for dev mode badge |
| `APP_NAME` | `Gallery` | Site title |
| `UPLOAD_MAX_SIZE` | `16M` | Max upload size |
