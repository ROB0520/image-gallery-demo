import type mysql from 'mysql2'
import { dbReady, getDb } from '../../../lib/db'
import { jsonGetStats } from '../../../lib/store'

export async function GET() {
  if (dbReady) {
    try {
      const db = await getDb()
      const [rows] = await db!.query<mysql.RowDataPacket[]>(
        'SELECT COUNT(*) as count, COALESCE(SUM(file_size), 0) as total_size FROM images'
      )
      return Response.json(rows[0])
    } catch { /* fall through */ }
  }
  return Response.json(jsonGetStats())
}
