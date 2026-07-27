# Image Gallery — Next.js

Full-stack Next.js App Router application with API routes and server-rendered pages.

## Stack

- **Framework:** Next.js 16 (App Router)
- **Styling:** Tailwind CSS v4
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
| `npm start` | Start production server |

## Architecture

- **Page routes:** `app/page.tsx` (gallery), `app/upload/page.tsx`, `app/view/[id]/page.tsx`
- **API routes:** `app/api/images/route.ts`, `app/api/images/[id]/route.ts`, `app/api/config/route.ts`, `app/api/stats/route.ts`
- **Image serving:** Route handler at `app/api/uploads/[...path]/route.ts` with directory traversal protection
- **`'use client'`** components for interactive pages (upload form, gallery delete, description editor)

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4` | MySQL connection |
| `APP_ENV` | `production` | Set to `development` for dev mode badge |
| `APP_NAME` | `Gallery` | Site title |
| `UPLOAD_MAX_SIZE` | `16M` | Max upload size |
