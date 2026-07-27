/**
 * JSON file-based image store (fallback when MySQL is unavailable).
 * Mirrors the PHP version's file-based storage exactly.
 */

import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join } from 'path'

const DATA_FILE = join(process.cwd(), 'data', 'images.json')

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

function readStore(): ImageRecord[] {
  if (!existsSync(DATA_FILE)) return []
  try {
    const data = readFileSync(DATA_FILE, 'utf-8')
    return data ? JSON.parse(data) : []
  } catch {
    return []
  }
}

function writeStore(images: ImageRecord[]): void {
  const dir = join(process.cwd(), 'data')
  if (!existsSync(dir)) {
    const { mkdirSync } = require('fs')
    mkdirSync(dir, { recursive: true })
  }
  writeFileSync(DATA_FILE, JSON.stringify(images, null, 2), 'utf-8')
}

export function jsonGetAll(): ImageRecord[] {
  const images = readStore()
  images.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  return images
}

export function jsonGetById(id: string): ImageRecord | null {
  return readStore().find((i) => String(i.id) === String(id)) || null
}

export function jsonInsert(record: Omit<ImageRecord, 'id' | 'created_at' | 'updated_at'>): ImageRecord {
  const images = readStore()
  const maxId = images.reduce((mx, i) => Math.max(mx, parseInt(i.id) || 0), 0)
  const now = new Date().toISOString().replace('T', ' ').split('.')[0]
  const newRecord: ImageRecord = {
    ...record,
    id: String(maxId + 1),
    created_at: now,
    updated_at: now,
  }
  images.push(newRecord)
  writeStore(images)
  return newRecord
}

export function jsonUpdate(id: string, data: Partial<ImageRecord>): ImageRecord | null {
  const images = readStore()
  const idx = images.findIndex((i) => String(i.id) === String(id))
  if (idx === -1) return null
  Object.assign(images[idx], data)
  images[idx].updated_at = new Date().toISOString().replace('T', ' ').split('.')[0]
  writeStore(images)
  return images[idx]
}

export function jsonDelete(id: string): boolean {
  const images = readStore()
  const idx = images.findIndex((i) => String(i.id) === String(id))
  if (idx === -1) return false
  images.splice(idx, 1)
  writeStore(images)
  return true
}

export function jsonGetStats(): { count: number; total_size: number } {
  const images = readStore()
  const count = images.length
  const totalSize = images.reduce((sum, i) => sum + (parseInt(String(i.file_size)) || 0), 0)
  return { count, total_size: totalSize }
}
