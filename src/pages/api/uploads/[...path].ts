import type { APIRoute } from 'astro'
import { join, normalize, relative } from 'node:path'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { config } from '../../../lib/config.js'

const MIME_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

export const GET: APIRoute = async ({ params }) => {
  const segments = (params.path as string | undefined)?.split('/').filter(Boolean) ?? []

  if (segments.length === 0) {
    return new Response('Not found', { status: 404 })
  }

  // Directory traversal protection
  const uploadDir = config.upload_dir
  const resolvedPath = normalize(relative(uploadDir, join(uploadDir, ...segments)))
  if (resolvedPath.startsWith('..') || resolvedPath.startsWith('/') || resolvedPath.startsWith('\\')) {
    return new Response('Forbidden', { status: 403 })
  }

  const fullPath = join(uploadDir, resolvedPath)
  if (!existsSync(fullPath)) {
    return new Response('Not found', { status: 404 })
  }

  const ext = segments[segments.length - 1]?.split('.').pop()?.toLowerCase() || ''
  const buffer = await readFile(fullPath)

  return new Response(buffer, {
    status: 200,
    headers: {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
