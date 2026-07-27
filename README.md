# Image Gallery — Express

Standalone Express application with server-rendered EJS templates and vanilla JavaScript interactions (no SPA, no React).

## Stack

- **Server:** Express 4
- **Templating:** EJS with `express-ejs-layouts`
- **Styling:** Tailwind CSS v4 (pre-compiled via `@tailwindcss/cli`)
- **Uploads:** Multer
- **Database:** MySQL (primary) / `data/images.json` (fallback)
- **Libraries:** mysql2, image-size

## Getting Started

```bash
npm install
npm run build:css     # compile Tailwind CSS
npm run dev           # starts on port 3001 (auto-reload via --watch)
```

Open http://localhost:3001

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server with `--watch` |
| `npm start` | Production start |
| `npm run build:css` | Compile Tailwind CSS input → output |
| `npm run watch:css` | Watch mode for CSS changes |

## Architecture

- **Server-rendered pages** via EJS templates in `views/`:
  - `layout.ejs` — full app shell (Header, StatsBar, DbOfflineBanner, FlashMessage, Footer)
  - `index.ejs` — gallery grid with delete buttons
  - `upload.ejs` — upload form
  - `view.ejs` — image detail with description editor
- **API endpoints** at `/api/*` in `server.js` — identical contract to all other stacks
- **Client JS** at `public/js/` — vanilla JavaScript for interactivity:
  - `gallery.js` — delete image with confirmation dialog
  - `upload.js` — FormData upload with loading state
  - `view.js` — save description and delete
- **CSS** — Tailwind v4 compiled to `public/css/styles.css`, brand colors via `@theme`
- **Flash messages** — inline script in `layout.ejs` reads `?success=` / `?error=` from URL

### Notable Differences

This is the only non-SPA JavaScript implementation. Pages are rendered entirely on the server and use vanilla JS for client interactions — no build step needed for the frontend.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4` | MySQL connection |
| `APP_ENV` | `production` | Set to `development` for dev mode badge |
| `APP_NAME` | `Gallery` | Site title |
| `UPLOAD_MAX_SIZE` | `16M` | Max upload size |
| `PORT` | `3001` | Server port |
