import type { APIRoute } from 'astro'
import { unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { config } from '../../../lib/config.js'
import { dbReady, getPool } from '../../../lib/db.js'
import { jsonGetById, jsonUpdate, jsonDelete } from '../../../lib/store.js'

export const GET: APIRoute = async ({ params }) => {
  const id = params.id!
  if (dbReady) {
    const pool = getPool()
    try {
      const [rows] = await pool!.query('SELECT * FROM images WHERE id = ?', [id])
      const rowsData = rows as mysql.RowDataPacket[]
      if (rowsData.length === 0) {
        return new Response(JSON.stringify({ error: 'Image not found.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify(rowsData[0]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch {
      // fall through
    }
  }
  const entry = jsonGetById(id)
  if (!entry) {
    return new Response(JSON.stringify({ error: 'Image not found.' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return new Response(JSON.stringify(entry), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const PUT: APIRoute = async ({ params, request }) => {
  const id = params.id!
  const body = await request.json()
  const description = body.description ?? null

  if (dbReady) {
    const pool = getPool()
    try {
      const [res] = await pool!.execute('UPDATE images SET description = ? WHERE id = ?', [description, id])
      if ((res as mysql.ResultSetHeader).affectedRows === 0) {
        return new Response(JSON.stringify({ error: 'Image not found.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      const [rows] = await pool!.query('SELECT * FROM images WHERE id = ?', [id])
      return new Response(JSON.stringify((rows as mysql.RowDataPacket[])[0]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch {
      // fall through
    }
  }

  const updated = jsonUpdate(id, { description })
  if (!updated) {
    return new Response(JSON.stringify({ error: 'Image not found.' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return new Response(JSON.stringify(updated), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const DELETE: APIRoute = async ({ params }) => {
  const id = params.id!
  let filename: string | undefined

  if (dbReady) {
    const pool = getPool()
    try {
      const [rows] = await pool!.query('SELECT filename FROM images WHERE id = ?', [id])
      const rowsData = rows as mysql.RowDataPacket[]
      if (rowsData.length === 0) {
        return new Response(JSON.stringify({ error: 'Image not found.' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      filename = rowsData[0].filename as string
      await pool!.execute('DELETE FROM images WHERE id = ?', [id])
    } catch {
      // fall through
    }
  } else {
    const entry = jsonGetById(id)
    if (!entry) {
      return new Response(JSON.stringify({ error: 'Image not found.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    filename = entry.filename
    jsonDelete(id)
  }

  // Delete file from disk
  if (filename) {
    try {
      await unlink(join(config.upload_dir, filename))
    } catch {
      // file may not exist
    }
  }

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}
