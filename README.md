# Image Gallery — Vite + React

React SPA frontend with a standalone Express API backend.

## Stack

- **Frontend:** Vite + React 18 + React Router + Tailwind CSS v4
- **Backend:** Express + Multer + MySQL2 + image-size
- **Database:** MySQL (primary) / `data/images.json` (fallback)

## Getting Started

```bash
npm install
npm run dev        # starts frontend (port 5173) + backend (port 3001)
```

Open http://localhost:5173

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start both frontend + backend concurrently |
| `npm run dev:client` | Frontend only (Vite dev server) |
| `npm run dev:server` | Backend only (Express on port 3001) |
| `npm run build` | Build frontend for production |
| `npm start` | Start production server (serves built frontend + API) |

## Architecture

Vite proxies `/api/*` and `/uploads/*` requests to the Express backend (port 3001). In production the Express server serves both the built frontend and the API from a single process.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4` | MySQL connection |
| `APP_ENV` | `production` | Set to `development` for dev mode badge |
| `APP_NAME` | `Gallery` | Site title |
| `UPLOAD_MAX_SIZE` | `16M` | Max upload size |
| `PORT` | `3001` | Express server port |
