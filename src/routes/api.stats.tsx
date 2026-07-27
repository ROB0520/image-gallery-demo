import { createFileRoute } from '@tanstack/react-router'
import type mysql from 'mysql2'
import { dbReady, getDb } from '../lib/db'
import { jsonGetStats } from '../lib/store'

export const Route = createFileRoute('/api/stats')({
  server: {
    handlers: {
      GET: async () => {
        if (dbReady) {
          try {
            const db = await getDb()
            const [rows] = await db!.query<mysql.RowDataPacket[]>(
              'SELECT COUNT(*) as count, COALESCE(SUM(file_size), 0) as total_size FROM images'
            )
            return new Response(JSON.stringify(rows[0]), {
              headers: { 'Content-Type': 'application/json' },
            })
          } catch { /* fall through */ }
        }
        return new Response(JSON.stringify(jsonGetStats()), {
          headers: { 'Content-Type': 'application/json' },
        })
      },
    },
  },
})
