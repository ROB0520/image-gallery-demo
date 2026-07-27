import { NextRequest } from 'next/server'
import { existsSync, unlinkSync } from 'fs'
import { join } from 'path'
import type mysql from 'mysql2'
import { dbReady, getDb } from '../../../../lib/db'
import { jsonGetById, jsonUpdate, jsonDelete } from '../../../../lib/store'
import { config } from '../../../../lib/config'

type RouteParams = { params: Promise<{ id: string }> }

// GET /api/images/:id — single image
export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params

  if (dbReady) {
    try {
      const db = await getDb()
      const [rows] = await db!.execute('SELECT * FROM images WHERE id = ?', [id])
      const items = rows as any[]
      if (items.length) return Response.json(items[0])
      return Response.json({ error: 'Not found' }, { status: 404 })
    } catch { /* fall through */ }
  }

  const img = jsonGetById(id)
  if (!img) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(img)
}

// PUT /api/images/:id — update description
export async function PUT(request: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const body = await request.json()
  const desc = (body.description || '').trim() || null

  if (dbReady) {
    try {
      const db = await getDb()
      const [result] = await db!.execute('UPDATE images SET description = ? WHERE id = ?', [desc, id])
      if ((result as mysql.ResultSetHeader).affectedRows === 0) {
        return Response.json({ error: 'Not found' }, { status: 404 })
      }
      const [rows] = await db!.execute('SELECT * FROM images WHERE id = ?', [id])
      return Response.json((rows as any[])[0])
    } catch { /* fall through */ }
  }

  const updated = jsonUpdate(id, { description: desc })
  if (!updated) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(updated)
}

// DELETE /api/images/:id
export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  const { id } = await params

  // Resolve filename first
  let filename: string | null = null

  if (dbReady) {
    try {
      const db = await getDb()
      const [rows] = await db!.execute('SELECT filename FROM images WHERE id = ?', [id])
      const items = rows as any[]
      if (items.length) filename = items[0].filename
      await db!.execute('DELETE FROM images WHERE id = ?', [id])
    } catch { /* fall through */ }
  }

  if (!filename) {
    const img = jsonGetById(id)
    if (!img) return Response.json({ error: 'Not found' }, { status: 404 })
    filename = img.filename
    jsonDelete(id)
  }

  // Remove file
  const filePath = join(config.upload_dir, filename!)
  if (existsSync(filePath)) unlinkSync(filePath)

  return Response.json({ success: true })
}
