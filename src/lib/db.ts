import mysql from 'mysql2/promise'
import { config } from './config.js'

export let dbReady = false
let pool: mysql.Pool | null = null

const schemaSQL = `
CREATE TABLE IF NOT EXISTS images (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  filename    VARCHAR(255) NOT NULL UNIQUE,
  original_name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  mime_type   VARCHAR(127) NOT NULL DEFAULT 'image/jpeg',
  file_size   INT UNSIGNED NOT NULL DEFAULT 0,
  width       INT UNSIGNED NULL,
  height      INT UNSIGNED NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`

export function getPool(): mysql.Pool | null {
  return pool
}

export async function initSchema(): Promise<void> {
  if (!pool) return
  try {
    await pool.query(schemaSQL)
  } catch (err) {
    console.error('Schema init failed:', err)
  }
}

export async function connectDb(): Promise<void> {
  try {
    pool = mysql.createPool({
      uri: config.db_url,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
    })
    const conn = await pool.getConnection()
    conn.release()
    dbReady = true
    console.log('MySQL connected')
    await initSchema()
  } catch (err) {
    dbReady = false
    pool = null
    console.warn('MySQL unavailable — using JSON file store')
  }
}
