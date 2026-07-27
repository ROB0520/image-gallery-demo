import type { APIRoute } from 'astro'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { config, parseSize, getYearMonthDir } from '../../lib/config.js'
import { dbReady, getPool } from '../../lib/db.js'
import { jsonGetAll, jsonInsert } from '../../lib/store.js'
import { extname } from 'node:path'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

export const GET: APIRoute = async () => {
  if (dbReady) {
    const pool = getPool()
    try {
      const [rows] = await pool!.query('SELECT * FROM images ORDER BY created_at DESC')
      return new Response(JSON.stringify(rows), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch {
      // fall through
    }
  }
  return new Response(JSON.stringify(jsonGetAll()), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const POST: APIRoute = async ({ request }) => {
  const formData = await request.formData()
  const file = formData.get('image') as File | null
  const description = (formData.get('description') as string | null) || null

  if (!file || file.size === 0) {
    return new Response(JSON.stringify({ error: 'No file received.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    return new Response(JSON.stringify({ error: 'Invalid type. Allowed: JPG, PNG, GIF, WebP.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const maxBytes = parseSize(config.upload_max)
  if (file.size > maxBytes) {
    return new Response(JSON.stringify({ error: `File too large. Max: ${config.upload_max}.` }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const ext = extname(file.name).toLowerCase() || '.jpg'
  const filename = `${randomUUID()}${ext}`
  const { relative } = getYearMonthDir()
  const destDir = join(config.upload_dir, relative)

  // Ensure directory exists
  if (!existsSync(destDir)) {
    await mkdir(destDir, { recursive: true })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const destPath = join(destDir, filename)
  await writeFile(destPath, buffer)

  // Get dimensions
  let width: number | null = null
  let height: number | null = null
  try {
    const sizeOf = (await import('image-size')).imageSize
    const dims = sizeOf(buffer)
    width = dims.width ?? null
    height = dims.height ?? null
  } catch {
    // non-image or parse error
  }

  const record = {
    filename: `${relative}/${filename}`,
    original_name: file.name,
    description,
    mime_type: file.type,
    file_size: file.size,
    width,
    height,
  }

  // Try MySQL first
  if (dbReady) {
    const pool = getPool()
    try {
      const [result] = await pool!.execute(
        `INSERT INTO images (filename, original_name, description, mime_type, file_size, width, height) VALUES (?,?,?,?,?,?,?)`,
        [record.filename, record.original_name, record.description, record.mime_type, record.file_size, record.width, record.height],
      )
      const insertId = (result as mysql.ResultSetHeader).insertId
      const [rows] = await pool!.query('SELECT * FROM images WHERE id = ?', [insertId])
      return new Response(JSON.stringify((rows as mysql.RowDataPacket[])[0]), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch {
      // fall through to JSON
    }
  }

  const entry = jsonInsert(record)
  return new Response(JSON.stringify(entry), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  })
}
