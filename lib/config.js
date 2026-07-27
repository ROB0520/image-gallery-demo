import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, mkdirSync } from 'node:fs'

const __dirname = join(fileURLToPath(import.meta.url), '..', '..')

export const config = {
  db_url:     process.env.DATABASE_URL || 'mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4',
  app_env:    process.env.APP_ENV      || 'production',
  app_name:   process.env.APP_NAME     || 'Gallery',
  upload_max: process.env.UPLOAD_MAX_SIZE || '16M',
  port:       parseInt(process.env.PORT || '3001', 10),
  upload_dir: join(__dirname, 'uploads'),
  data_dir:   join(__dirname, 'data'),
}

// Bootstrap directories
for (const dir of [config.data_dir, config.upload_dir]) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
}

export function parseSize(size) {
  const unit = size.slice(-1).toUpperCase()
  const val = parseInt(size, 10)
  switch (unit) {
    case 'G': return val * 1073741824
    case 'M': return val * 1048576
    case 'K': return val * 1024
    default:  return val
  }
}

export function getYearMonthDir() {
  const now = new Date()
  const year  = String(now.getFullYear())
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return { year, month, relative: `${year}/${month}` }
}
