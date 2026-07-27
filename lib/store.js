import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { config } from './config.js'

const DATA_FILE = join(config.data_dir, 'images.json')

function readStore() {
  if (!existsSync(DATA_FILE)) return []
  try {
    const data = readFileSync(DATA_FILE, 'utf-8')
    return data ? JSON.parse(data) : []
  } catch { return [] }
}

function writeStore(images) {
  if (!existsSync(config.data_dir)) mkdirSync(config.data_dir, { recursive: true })
  writeFileSync(DATA_FILE, JSON.stringify(images, null, 2), 'utf-8')
}

export function jsonGetAll() {
  const images = readStore()
  images.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  return images
}

export function jsonGetById(id) {
  return readStore().find((i) => String(i.id) === String(id)) || null
}

export function jsonInsert(record) {
  const images = readStore()
  const maxId = images.reduce((mx, i) => Math.max(mx, parseInt(i.id) || 0), 0)
  const now = new Date().toISOString().replace('T', ' ').split('.')[0]
  const entry = { ...record, id: String(maxId + 1), created_at: now, updated_at: now }
  images.push(entry)
  writeStore(images)
  return entry
}

export function jsonUpdate(id, data) {
  const images = readStore()
  const idx = images.findIndex((i) => String(i.id) === String(id))
  if (idx === -1) return null
  Object.assign(images[idx], data)
  images[idx].updated_at = new Date().toISOString().replace('T', ' ').split('.')[0]
  writeStore(images)
  return images[idx]
}

export function jsonDelete(id) {
  const images = readStore()
  const idx = images.findIndex((i) => String(i.id) === String(id))
  if (idx === -1) return false
  images.splice(idx, 1)
  writeStore(images)
  return true
}

export function jsonGetStats() {
  const images = readStore()
  return { count: images.length, total_size: images.reduce((sum, i) => sum + (parseInt(i.file_size) || 0), 0) }
}
