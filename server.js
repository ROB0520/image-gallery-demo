/**
 * Image Gallery — Standalone Express (EJS + MySQL + JSON fallback)
 *
 * Environment variables:
 *   DATABASE_URL      MySQL connection string
 *   APP_ENV           production | development
 *   APP_NAME          Site title
 *   PORT              Express server port (default: 3001)
 *   UPLOAD_MAX_SIZE   Max upload size string (e.g. 16M)
 */

import express from 'express'
import layouts from 'express-ejs-layouts'
import multer from 'multer'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

import { config, parseSize, getYearMonthDir } from './lib/config.js'
import { dbReady, getDb, initSchema } from './lib/db.js'
import { jsonGetAll, jsonGetById, jsonInsert, jsonUpdate, jsonDelete, jsonGetStats } from './lib/store.js'

// ── 1. Bootstrap ──────────────────────────────────────

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

// ── 2. Multer ─────────────────────────────────────────

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const { year, month } = getYearMonthDir()
    const dir = join(config.upload_dir, year, month)
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    cb(null, dir)
  },
  filename: (req, file, cb) => {
    const ext = file.originalname.split('.').pop().toLowerCase()
    cb(null, `${randomUUID()}.${ext}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: parseSize(config.upload_max) },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true)
    else cb(new Error('Invalid type. Allowed: JPG, PNG, GIF, WebP.'))
  },
})

// ── 3. Express app ───────────────────────────────────

const app = express()

app.set('view engine', 'ejs')
app.set('views', join(import.meta.dirname, 'views'))
app.set('layout', 'layout')

app.use(layouts)
app.use(express.json())
app.use('/uploads', express.static(config.upload_dir))
app.use(express.static(join(import.meta.dirname, 'public')))

// ── 4. Globals (available in all templates) ────────────

function formatBytes(bytes) {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const pow = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3)
  return (bytes / Math.pow(1024, pow)).toFixed(pow > 0 ? 1 : 0) + ' ' + units[pow]
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr.replace(' ', 'T'))
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

app.locals.formatBytes = formatBytes
app.locals.formatDate = formatDate

async function getStats() {
  if (dbReady) {
    const pool = await getDb()
    try {
      const [rows] = await pool.query('SELECT COUNT(*) AS count, COALESCE(SUM(file_size), 0) AS total_size FROM images')
      return { count: rows[0].count, total_size: rows[0].total_size }
    } catch { /* fall through */ }
  }
  return jsonGetStats()
}

// ── 5. API routes ────────────────────────────────────

app.get('/api/config', (req, res) => {
  res.json({ app_name: config.app_name, app_env: config.app_env, db_ready: dbReady })
})

app.get('/api/stats', async (req, res) => {
  res.json(await getStats())
})

app.get('/api/images', async (req, res) => {
  if (dbReady) {
    const pool = await getDb()
    try {
      const [rows] = await pool.query('SELECT * FROM images ORDER BY created_at DESC')
      return res.json(rows)
    } catch { /* fall through */ }
  }
  res.json(jsonGetAll())
})

app.get('/api/images/:id', async (req, res) => {
  if (dbReady) {
    const pool = await getDb()
    try {
      const [rows] = await pool.execute('SELECT * FROM images WHERE id = ?', [req.params.id])
      if (rows.length) return res.json(rows[0])
      return res.status(404).json({ error: 'Not found' })
    } catch { /* fall through */ }
  }
  const img = jsonGetById(req.params.id)
  if (!img) return res.status(404).json({ error: 'Not found' })
  res.json(img)
})

app.post('/api/images', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file received.' })

    const { relative } = getYearMonthDir()
    const description = (req.body.description || '').trim() || null
    const relativePath = `${relative}/${req.file.filename}`

    let width = null, height = null
    try {
      const sizeOf = (await import('image-size')).default
      const dims = sizeOf(req.file.path)
      width = dims.width
      height = dims.height
    } catch { /* non-fatal */ }

    const record = {
      filename: relativePath,
      original_name: req.file.originalname,
      description,
      mime_type: req.file.mimetype,
      file_size: req.file.size,
      width, height,
    }

    if (dbReady) {
      const pool = await getDb()
      try {
        const [result] = await pool.execute(
          `INSERT INTO images (filename, original_name, description, mime_type, file_size, width, height)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [record.filename, record.original_name, record.description, record.mime_type, record.file_size, record.width, record.height]
        )
        const [rows] = await pool.execute('SELECT * FROM images WHERE id = ?', [result.insertId])
        return res.status(201).json(rows[0])
      } catch {
        try { unlinkSync(req.file.path) } catch { /* ignore */ }
        return res.status(500).json({ error: 'Database error.' })
      }
    }

    const entry = jsonInsert(record)
    if (!entry) {
      try { unlinkSync(req.file.path) } catch { /* ignore */ }
      return res.status(500).json({ error: 'Failed to store metadata.' })
    }
    res.status(201).json(entry)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.put('/api/images/:id', async (req, res) => {
  const desc = (req.body.description || '').trim() || null

  if (dbReady) {
    const pool = await getDb()
    try {
      const [result] = await pool.execute('UPDATE images SET description = ? WHERE id = ?', [desc, req.params.id])
      if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' })
      const [rows] = await pool.execute('SELECT * FROM images WHERE id = ?', [req.params.id])
      return res.json(rows[0])
    } catch { /* fall through */ }
  }

  const updated = jsonUpdate(req.params.id, { description: desc })
  if (!updated) return res.status(404).json({ error: 'Not found' })
  res.json(updated)
})

app.delete('/api/images/:id', async (req, res) => {
  let filename = null

  if (dbReady) {
    const pool = await getDb()
    try {
      const [rows] = await pool.execute('SELECT filename FROM images WHERE id = ?', [req.params.id])
      if (rows.length) filename = rows[0].filename
      await pool.execute('DELETE FROM images WHERE id = ?', [req.params.id])
    } catch { /* fall through */ }
  }

  if (!filename) {
    const img = jsonGetById(req.params.id)
    if (!img) return res.status(404).json({ error: 'Not found' })
    filename = img.filename
    jsonDelete(req.params.id)
  }

  const filePath = join(config.upload_dir, filename)
  if (existsSync(filePath)) unlinkSync(filePath)

  res.json({ success: true })
})

// ── 6. Page routes ───────────────────────────────────

app.get('/', async (req, res) => {
  const [images, stats] = await Promise.all([
    dbReady
      ? (await getDb()).query('SELECT * FROM images ORDER BY created_at DESC').then(r => r[0]).catch(() => jsonGetAll())
      : jsonGetAll(),
    getStats(),
  ])
  res.render('index', {
    appName: config.app_name,
    appEnv: config.app_env,
    dbReady,
    images,
    stats,
    currentPath: '/',
  })
})

app.get('/upload', async (req, res) => {
  const stats = await getStats()
  res.render('upload', {
    appName: config.app_name,
    appEnv: config.app_env,
    dbReady,
    stats,
    currentPath: '/upload',
  })
})

app.get('/view/:id', async (req, res) => {
  let image = null

  if (dbReady) {
    const pool = await getDb()
    try {
      const [rows] = await pool.execute('SELECT * FROM images WHERE id = ?', [req.params.id])
      if (rows.length) image = rows[0]
    } catch { /* fall through */ }
  }

  if (!image) image = jsonGetById(req.params.id)
  const stats = await getStats()

  if (!image) {
    return res.status(404).render('view', {
      appName: config.app_name,
      appEnv: config.app_env,
      dbReady,
      stats,
      image: null,
      currentPath: '/view',
    })
  }

  res.render('view', {
    appName: config.app_name,
    appEnv: config.app_env,
    dbReady,
    stats,
    image,
    currentPath: '/view',
  })
})

// ── 7. Error handling ────────────────────────────────

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: `File too large. Max: ${config.upload_max}.` })
    }
    return res.status(400).json({ error: err.message })
  }
  if (err) return res.status(400).json({ error: err.message })
  next()
})

// ── 8. Start ─────────────────────────────────────────

async function start() {
  await initSchema()
  app.listen(config.port, () => {
    const mode = config.app_env === 'development' ? ' (dev)' : ''
    console.log(`🚀 ${config.app_name} running on http://localhost:${config.port}${mode}`)
  })
}

start()
