import { createFileRoute } from '@tanstack/react-router'
import { existsSync, unlinkSync } from 'fs'
import { join } from 'path'
import type mysql from 'mysql2'
import { dbReady, getDb } from '../lib/db'
import { jsonGetById, jsonUpdate, jsonDelete } from '../lib/store'
import { config } from '../lib/config'

export const Route = createFileRoute('/api/images/$id')({
  server: {
    handlers: {
      // GET /api/images/:id — single image
      GET: async ({ params }) => {
        const { id } = params

        if (dbReady) {
          try {
            const db = await getDb()
            const [rows] = await db!.execute('SELECT * FROM images WHERE id = ?', [id])
            const items = rows as any[]
            if (items.length) {
              return new Response(JSON.stringify(items[0]), {
                headers: { 'Content-Type': 'application/json' },
              })
            }
            return new Response(JSON.stringify({ error: 'Not found' }), {
              status: 404, headers: { 'Content-Type': 'application/json' },
            })
          } catch { /* fall through */ }
        }

        const img = jsonGetById(id)
        if (!img) {
          return new Response(JSON.stringify({ error: 'Not found' }), {
            status: 404, headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(JSON.stringify(img), {
          headers: { 'Content-Type': 'application/json' },
        })
      },

      // PUT /api/images/:id — update description
      PUT: async ({ request, params }) => {
        const { id } = params
        const body = await request.json()
        const desc = (body.description || '').trim() || null

        if (dbReady) {
          try {
            const db = await getDb()
            const [result] = await db!.execute('UPDATE images SET description = ? WHERE id = ?', [desc, id])
            if ((result as mysql.ResultSetHeader).affectedRows === 0) {
              return new Response(JSON.stringify({ error: 'Not found' }), {
                status: 404, headers: { 'Content-Type': 'application/json' },
              })
            }
            const [rows] = await db!.execute('SELECT * FROM images WHERE id = ?', [id])
            return new Response(JSON.stringify((rows as any[])[0]), {
              headers: { 'Content-Type': 'application/json' },
            })
          } catch { /* fall through */ }
        }

        const updated = jsonUpdate(id, { description: desc })
        if (!updated) {
          return new Response(JSON.stringify({ error: 'Not found' }), {
            status: 404, headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(JSON.stringify(updated), {
          headers: { 'Content-Type': 'application/json' },
        })
      },

      // DELETE /api/images/:id
      DELETE: async ({ params }) => {
        const { id } = params

        // Resolve filename first, then delete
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
          if (!img) {
            return new Response(JSON.stringify({ error: 'Not found' }), {
              status: 404, headers: { 'Content-Type': 'application/json' },
            })
          }
          filename = img.filename
          jsonDelete(id)
        }

        // Remove physical file
        const filePath = join(config.upload_dir, filename!)
        if (existsSync(filePath)) unlinkSync(filePath)

        return new Response(JSON.stringify({ success: true }), {
          headers: { 'Content-Type': 'application/json' },
        })
      },
    },
  },
})
