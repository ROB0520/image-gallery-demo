import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { config } from './config.js'

export interface ImageRecord {
  id: string
  filename: string
  original_name: string
  description: string | null
  mime_type: string
  file_size: number
  width: number | null
  height: number | null
  created_at: string
  updated_at: string
}

const dataFile = join(config.data_dir, 'images.json')

function readAll(): ImageRecord[] {
  if (!existsSync(dataFile)) return []
  try {
    const raw = readFileSync(dataFile, 'utf-8')
    return JSON.parse(raw) as ImageRecord[]
  } catch {
    return []
  }
}

function writeAll(records: ImageRecord[]): void {
  writeFileSync(dataFile, JSON.stringify(records, null, 2), 'utf-8')
}

export function jsonGetAll(): ImageRecord[] {
  return readAll()
}

export function jsonGetById(id: string): ImageRecord | undefined {
  return readAll().find((r) => r.id === id)
}

export function jsonInsert(record: Omit<ImageRecord, 'id' | 'created_at' | 'updated_at'>): ImageRecord {
  const records = readAll()
  const nextId = records.length > 0 ? String(Math.max(...records.map((r) => Number(r.id))) + 1) : '1'
  const now = new Date()
  const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
  const entry: ImageRecord = { id: nextId, ...record, created_at: ts, updated_at: ts }
  records.push(entry)
  writeAll(records)
  return entry
}

export function jsonUpdate(id: string, data: Partial<Omit<ImageRecord, 'id' | 'created_at' | 'updated_at'>>): ImageRecord | undefined {
  const records = readAll()
  const idx = records.findIndex((r) => r.id === id)
  if (idx === -1) return undefined
  const now = new Date()
  const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
  records[idx] = { ...records[idx], ...data, updated_at: ts }
  writeAll(records)
  return records[idx]
}

export function jsonDelete(id: string): boolean {
  const records = readAll()
  const idx = records.findIndex((r) => r.id === id)
  if (idx === -1) return false
  const [removed] = records.splice(idx, 1)
  writeAll(records)
  return true
}

export function jsonGetStats(): { count: number; total_size: number } {
  const records = readAll()
  const count = records.length
  const total_size = records.reduce((sum, r) => sum + r.file_size, 0)
  return { count, total_size }
}
