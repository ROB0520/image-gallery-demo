/**
 * Application configuration from environment variables.
 *
 * Environment variables (same as PHP/Next.js versions):
 *   DATABASE_URL     MySQL connection string
 *   APP_ENV          production | development
 *   APP_NAME         Site title
 *   UPLOAD_MAX_SIZE  Max upload size string (e.g. 16M)
 */

import { join } from 'path'

export const config = {
  db_url:     process.env.DATABASE_URL || 'mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4',
  app_env:    process.env.APP_ENV      || 'production',
  app_name:   process.env.APP_NAME     || 'Gallery',
  upload_max: process.env.UPLOAD_MAX_SIZE || '16M',
  upload_dir: getUploadDir(),
  data_dir:   getDataDir(),
}

function getUploadDir(): string {
  return join(process.cwd(), 'uploads')
}

function getDataDir(): string {
  return join(process.cwd(), 'data')
}

export function parseSize(size: string): number {
  const unit = size.slice(-1).toUpperCase()
  const val = parseInt(size, 10)
  switch (unit) {
    case 'G': return val * 1073741824
    case 'M': return val * 1048576
    case 'K': return val * 1024
    default:  return val
  }
}

export function getYearMonthDir(): { year: string; month: string; relative: string } {
  const now = new Date()
  const year  = String(now.getFullYear())
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return { year, month, relative: `${year}/${month}` }
}
