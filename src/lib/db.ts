/**
 * MySQL database connection with schema initialization.
 * Gracefully falls back to JSON file storage if DB is unavailable.
 */

import mysql from 'mysql2/promise'
import { config } from './config'

let dbPool: mysql.Pool | null = null
export let dbReady = false

export async function getDb(): Promise<mysql.Pool | null> {
  if (dbPool !== null) return dbPool
  try {
    const url = new URL(config.db_url)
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
    })
    // Test connection
    const conn = await dbPool.getConnection()
    conn.release()
    console.log('✅ MySQL connected')
    return dbPool
  } catch {
    console.log('⚠️  MySQL unavailable — using JSON file storage')
    dbPool = null
    return null
  }
}

export async function initSchema(): Promise<boolean> {
  const db = await getDb()
  if (!db) { dbReady = false; return false }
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    dbReady = true
    return true
  } catch {
    console.log('⚠️  Schema init failed — using JSON fallback')
    dbReady = false
    return false
  }
}
