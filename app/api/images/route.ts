import { NextRequest } from 'next/server'
import { randomUUID } from 'crypto'
import { writeFile, mkdir } from 'fs/promises'
import { existsSync, unlinkSync } from 'fs'
import { join } from 'path'
import type mysql from 'mysql2'
import sizeOf from 'image-size'
import { dbReady, getDb } from '../../../lib/db'
import { jsonGetAll, jsonInsert } from '../../../lib/store'
import { config, getYearMonthDir, parseSize } from '../../../lib/config'

// GET /api/images — list all
export async function GET() {
  if (dbReady) {
    try {
      const db = await getDb()
      const [rows] = await db!.query('SELECT * FROM images ORDER BY created_at DESC')
      return Response.json(rows)
    } catch { /* fall through */ }
  }
  return Response.json(jsonGetAll())
}

// POST /api/images — upload
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('image') as File | null
    const description = ((formData.get('description') as string) || '').trim()

    if (!file) {
      return Response.json({ error: 'No file received.' }, { status: 400 })
    }

    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (!allowed.includes(file.type)) {
      return Response.json({ error: 'Invalid type. Allowed: JPG, PNG, GIF, WebP.' }, { status: 400 })
    }

    const maxBytes = parseSize(config.upload_max)
    if (file.size > maxBytes) {
      return Response.json({ error: `File too large. Max: ${config.upload_max}.` }, { status: 400 })
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const filename = `${randomUUID()}.${ext}`
    const { year, month, relative } = getYearMonthDir()
    const relativePath = `${relative}/${filename}`

    // Save file
    const uploadDir = join(config.upload_dir, year, month)
    await mkdir(uploadDir, { recursive: true })
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(join(uploadDir, filename), buffer)

    // Get dimensions
    let width: number | null = null
    let height: number | null = null
    try {
      const dims = sizeOf(buffer)
      width = dims.width
      height = dims.height
    } catch { /* non-fatal */ }

    // Store metadata
    if (dbReady) {
      try {
        const db = await getDb()
        const [result] = await db!.execute(
          `INSERT INTO images (filename, original_name, description, mime_type, file_size, width, height)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [relativePath, file.name, description || null, file.type, file.size, width, height]
        )
        const insertId = (result as mysql.ResultSetHeader).insertId
        const [rows] = await db!.execute('SELECT * FROM images WHERE id = ?', [insertId])
        return Response.json((rows as any[])[0], { status: 201 })
      } catch {
        // DB insert failed — clean up file
        try { unlinkSync(join(uploadDir, filename)) } catch { /* ignore */ }
        return Response.json({ error: 'Database error.' }, { status: 500 })
      }
    }

    // JSON fallback
    const record = jsonInsert({
      filename: relativePath,
      original_name: file.name,
      description: description || null,
      mime_type: file.type,
      file_size: file.size,
      width, height,
    })
    if (!record) {
      try { unlinkSync(join(uploadDir, filename)) } catch { /* ignore */ }
      return Response.json({ error: 'Failed to store metadata.' }, { status: 500 })
    }
    return Response.json(record, { status: 201 })
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 })
  }
}
