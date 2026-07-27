import { defineEventHandler, getRouterParam, createError, setResponseHeader } from 'h3'
import { readFile } from 'fs/promises'
import { existsSync } from 'fs'
import { join, normalize, relative } from 'path'

// Nitro server route to handle /api/uploads/* file serving.
// Runs before TanStack Router, avoiding the splat route limitation.
export default defineEventHandler(async (event) => {
  const path = getRouterParam(event, 'path') || ''
  const segments = path.split('/').filter(Boolean)

  if (segments.length === 0) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }

  const uploadDir = join(process.cwd(), 'uploads')
  const filePath = join(uploadDir, ...segments)
  const resolvedPath = normalize(relative(uploadDir, filePath))

  // Prevent directory traversal
  if (resolvedPath.startsWith('..') || resolvedPath.startsWith('/') || resolvedPath.startsWith('\\')) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }

  const fullPath = join(uploadDir, resolvedPath)
  if (!existsSync(fullPath)) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }

  const ext = segments[segments.length - 1]?.split('.').pop()?.toLowerCase() || ''
  const mimeTypes: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
  }

  const buffer = await readFile(fullPath)
  setResponseHeader(event, 'Content-Type', mimeTypes[ext] || 'application/octet-stream')
  setResponseHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
  return buffer
})
