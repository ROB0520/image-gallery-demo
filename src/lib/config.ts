import { join } from 'node:path'

export interface AppConfig {
  db_url: string
  app_env: string
  app_name: string
  upload_max: string
  upload_dir: string
  data_dir: string
}

export const config: AppConfig = {
  db_url: process.env.DATABASE_URL || 'mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4',
  app_env: process.env.APP_ENV || 'production',
  app_name: process.env.APP_NAME || 'Gallery',
  upload_max: process.env.UPLOAD_MAX_SIZE || '16M',
  upload_dir: join(process.cwd(), 'uploads'),
  data_dir: join(process.cwd(), 'data'),
}

export function parseSize(sizeStr: string): number {
  const match = sizeStr.match(/^(\d+(?:\.\d+)?)\s*(K|M|G)?$/i)
  if (!match) return 16 * 1024 * 1024
  const num = Number.parseFloat(match[1])
  const unit = match[2]?.toUpperCase()
  if (!unit) return Math.round(num)
  const units: Record<string, number> = { K: 1024, M: 1024 ** 2, G: 1024 ** 3 }
  return Math.round(num * (units[unit] || 1))
}

export function getYearMonthDir(): { year: string; month: string; relative: string } {
  const now = new Date()
  const year = String(now.getFullYear())
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return { year, month, relative: `${year}/${month}` }
}
