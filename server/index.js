/**
 * Image Gallery — Express + MySQL + JSON fallback
 *
 * Environment variables:
 *   DATABASE_URL   MySQL connection string (default: mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4)
 *   APP_ENV        production | development (default: production)
 *   APP_NAME       Site title (default: Gallery)
 *   PORT           Express server port (default: 3000)
 *   UPLOAD_MAX_SIZE Max upload size string (default: 16M)
 *
 * DB unavailable → transparent fallback to JSON file storage (same as PHP version).
 */

import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import cors from 'cors';
import mysql from 'mysql2/promise';
import { randomUUID } from 'crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import sizeOf from 'image-size';

// ── 1. Config (mirrors PHP version) ──────────────────

const __dirname = dirname(fileURLToPath(import.meta.url));

const config = {
  db_url:        process.env.DATABASE_URL || 'mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4',
  app_env:       process.env.APP_ENV      || 'production',
  app_name:      process.env.APP_NAME     || 'Gallery',
  upload_max:    process.env.UPLOAD_MAX_SIZE || '16M',
  port:          parseInt(process.env.PORT || '3000', 10),
  upload_dir:    join(__dirname, '..', 'uploads'),
  data_dir:      join(__dirname, 'data'),
};

// ── 2. Bootstrap directories ─────────────────────────

const DATA_FILE = join(config.data_dir, 'images.json');

for (const dir of [config.data_dir, config.upload_dir]) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

if (config.app_env === 'development') {
  console.log('⚙️  Dev mode enabled');
}

// ── 3. Database ──────────────────────────────────────

let dbPool = null;
let dbReady = false;

async function getDb() {
  if (dbPool !== null) return dbPool;
  try {
    const url = new URL(config.db_url);
    dbPool = mysql.createPool({
      host:     url.hostname,
      port:     parseInt(url.port || '3306', 10),
      user:     decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, '').split('?')[0],
      charset:  url.searchParams.get('charset') || 'utf8mb4',
      waitForConnections: true,
      connectionLimit: 5,
      connectTimeout: 5000,
    });
    // Test connection
    const conn = await dbPool.getConnection();
    conn.release();
    console.log('✅ MySQL connected');
    return dbPool;
  } catch (err) {
    console.log('⚠️  MySQL unavailable — using JSON file storage');
    dbPool = null;
    return null;
  }
}

async function initSchema() {
  const db = await getDb();
  if (!db) { dbReady = false; return false; }
  try {
    await db.execute(`CREATE TABLE IF NOT EXISTS images (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      filename VARCHAR(255) NOT NULL UNIQUE,
      original_name VARCHAR(255) NOT NULL,
      description TEXT NULL,
      mime_type VARCHAR(127) NOT NULL DEFAULT 'image/jpeg',
      file_size INT UNSIGNED NOT NULL DEFAULT 0,
      width INT UNSIGNED NULL,
      height INT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    dbReady = true;
    return true;
  } catch (err) {
    console.log('⚠️  Schema init failed — using JSON fallback');
    dbReady = false;
    return false;
  }
}

// ── 4. Helpers ───────────────────────────────────────

function parseSize(size) {
  const unit = size.slice(-1).toUpperCase();
  const val = parseInt(size, 10);
  switch (unit) {
    case 'G': return val * 1073741824;
    case 'M': return val * 1048576;
    case 'K': return val * 1024;
    default:  return val;
  }
}

function getYearMonthDir() {
  const now = new Date();
  const year  = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return { year, month, relative: `${year}/${month}` };
}

// ── 4b. JSON Store (fallback) ────────────────────────

function jsonRead() {
  if (!existsSync(DATA_FILE)) return [];
  try {
    const data = readFileSync(DATA_FILE, 'utf-8');
    return data ? JSON.parse(data) : [];
  } catch { return []; }
}

function jsonWrite(images) {
  writeFileSync(DATA_FILE, JSON.stringify(images, null, 2), 'utf-8');
}

function jsonGetAll() {
  const images = jsonRead();
  images.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return images;
}

function jsonGetById(id) {
  return jsonRead().find((i) => String(i.id) === String(id)) || null;
}

function jsonInsert(record) {
  const images = jsonRead();
  const maxId = images.reduce((mx, i) => Math.max(mx, parseInt(i.id) || 0), 0);
  record.id = String(maxId + 1);
  const now = new Date().toISOString().replace('T', ' ').split('.')[0];
  record.created_at = now;
  record.updated_at = now;
  images.push(record);
  jsonWrite(images);
  return record;
}

function jsonUpdate(id, data) {
  const images = jsonRead();
  const idx = images.findIndex((i) => String(i.id) === String(id));
  if (idx === -1) return null;
  Object.assign(images[idx], data);
  images[idx].updated_at = new Date().toISOString().replace('T', ' ').split('.')[0];
  jsonWrite(images);
  return images[idx];
}

function jsonDelete(id) {
  const images = jsonRead();
  const idx = images.findIndex((i) => String(i.id) === String(id));
  if (idx === -1) return false;
  images.splice(idx, 1);
  jsonWrite(images);
  return true;
}

function jsonGetStats() {
  const images = jsonRead();
  const count = images.length;
  const totalSize = images.reduce((sum, i) => sum + (parseInt(i.file_size) || 0), 0);
  return { count, total_size: totalSize };
}

// ── 5. Multer config ─────────────────────────────────

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const { year, month } = getYearMonthDir();
    const dir = join(config.upload_dir, year, month);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = file.originalname.split('.').pop().toLowerCase();
    cb(null, `${randomUUID()}.${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: parseSize(config.upload_max) },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid type. Allowed: JPG, PNG, GIF, WebP.'));
    }
  },
});

// ── 6. Express app ───────────────────────────────────

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(config.upload_dir));

// Expose config to frontend
app.get('/api/config', (req, res) => {
  res.json({
    app_name: config.app_name,
    app_env:  config.app_env,
    db_ready: dbReady,
  });
});

// ── 6a. CRUD: images ─────────────────────────────────

// GET /api/images — list all
app.get('/api/images', async (req, res) => {
  if (dbReady) {
    try {
      const [rows] = await dbPool.query('SELECT * FROM images ORDER BY created_at DESC');
      return res.json(rows);
    } catch { /* fall through */ }
  }
  res.json(jsonGetAll());
});

// GET /api/images/:id — single
app.get('/api/images/:id', async (req, res) => {
  if (dbReady) {
    try {
      const [rows] = await dbPool.execute('SELECT * FROM images WHERE id = ?', [req.params.id]);
      if (rows.length) return res.json(rows[0]);
      return res.status(404).json({ error: 'Not found' });
    } catch { /* fall through */ }
  }
  const img = jsonGetById(req.params.id);
  if (!img) return res.status(404).json({ error: 'Not found' });
  res.json(img);
});

// POST /api/images — upload
app.post('/api/images', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file received.' });
    }

    const { year, month, relative } = getYearMonthDir();
    const description = (req.body.description || '').trim();
    const relativePath = `${relative}/${req.file.filename}`;

    // Get image dimensions
    let width = null, height = null;
    try {
      const dims = sizeOf(req.file.path);
      width = dims.width;
      height = dims.height;
    } catch { /* non-fatal */ }

    if (dbReady) {
      try {
        const [result] = await dbPool.execute(
          `INSERT INTO images (filename, original_name, description, mime_type, file_size, width, height)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [relativePath, req.file.originalname, description || null, req.file.mimetype, req.file.size, width, height]
        );
        const [rows] = await dbPool.execute('SELECT * FROM images WHERE id = ?', [result.insertId]);
        return res.status(201).json(rows[0]);
      } catch (err) {
        // DB insert failed — clean up file
        try { unlinkSync(req.file.path); } catch { /* ignore */ }
        return res.status(500).json({ error: 'Database error.' });
      }
    }

    // JSON fallback
    const record = jsonInsert({
      filename:      relativePath,
      original_name: req.file.originalname,
      description:   description || null,
      mime_type:     req.file.mimetype,
      file_size:     req.file.size,
      width, height,
    });
    if (!record) {
      try { unlinkSync(req.file.path); } catch { /* ignore */ }
      return res.status(500).json({ error: 'Failed to store metadata.' });
    }
    res.status(201).json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/images/:id — update description
app.put('/api/images/:id', async (req, res) => {
  const desc = (req.body.description || '').trim() || null;

  if (dbReady) {
    try {
      const [result] = await dbPool.execute(
        'UPDATE images SET description = ? WHERE id = ?', [desc, req.params.id]
      );
      if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
      const [rows] = await dbPool.execute('SELECT * FROM images WHERE id = ?', [req.params.id]);
      return res.json(rows[0]);
    } catch { /* fall through */ }
  }

  const updated = jsonUpdate(req.params.id, { description: desc });
  if (!updated) return res.status(404).json({ error: 'Not found' });
  res.json(updated);
});

// DELETE /api/images/:id
app.delete('/api/images/:id', async (req, res) => {
  // Resolve filename from DB or JSON first
  let filename = null;

  if (dbReady) {
    try {
      const [rows] = await dbPool.execute('SELECT filename FROM images WHERE id = ?', [req.params.id]);
      if (rows.length) filename = rows[0].filename;
      await dbPool.execute('DELETE FROM images WHERE id = ?', [req.params.id]);
    } catch { /* fall through */ }
  }

  if (!filename) {
    const img = jsonGetById(req.params.id);
    if (!img) return res.status(404).json({ error: 'Not found' });
    filename = img.filename;
    jsonDelete(req.params.id);
  }

  // Remove file
  const filePath = join(config.upload_dir, filename);
  if (existsSync(filePath)) unlinkSync(filePath);

  res.json({ success: true });
});

// GET /api/stats
app.get('/api/stats', async (req, res) => {
  if (dbReady) {
    try {
      const [rows] = await dbPool.query(
        'SELECT COUNT(*) as count, COALESCE(SUM(file_size), 0) as total_size FROM images'
      );
      return res.json(rows[0]);
    } catch { /* fall through */ }
  }
  res.json(jsonGetStats());
});

// ── 6b. Serve built frontend (SPA fallback) ──────────
// In production, Express serves the Vite-built static files
// so the app is fully self-contained (no separate Vite dev server needed).
const distDir = join(__dirname, '..', 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  // Catch-all: serve index.html for all non-API, non-upload routes
  // (API routes above take priority since they're registered first).
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(join(distDir, 'index.html'));
  });
}

// ── 7. Error handling ────────────────────────────────

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: `File too large. Max: ${config.upload_max}.` });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

// ── 8. Start ─────────────────────────────────────────

async function start() {
  await initSchema();
  app.listen(config.port, () => {
    const mode = config.app_env === 'development' ? ' (dev)' : '';
    console.log(`🚀 ${config.app_name} running on http://localhost:${config.port}${mode}`);
  });
}

start();
