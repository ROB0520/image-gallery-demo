import type { APIRoute } from 'astro'
import { dbReady, getPool } from '../../lib/db.js'
import { jsonGetStats } from '../../lib/store.js'

export const GET: APIRoute = async () => {
  if (dbReady) {
    const pool = getPool()
    try {
      const [rows] = await pool!.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS count, COALESCE(SUM(file_size),0) AS total_size FROM images')
      return new Response(JSON.stringify({ count: rows[0].count, total_size: rows[0].total_size }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    } catch {
      // fall through to JSON
    }
  }
  const stats = jsonGetStats()
  return new Response(JSON.stringify(stats), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}
