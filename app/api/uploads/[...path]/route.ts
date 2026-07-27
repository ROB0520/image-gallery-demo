import { NextRequest } from 'next/server'
import { readFile } from 'fs/promises'
import { existsSync } from 'fs'
import { join, normalize, relative } from 'path'
import { config } from '../../../../lib/config'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params
  const filePath = join(config.upload_dir, ...path)
  const relativePath = normalize(relative(config.upload_dir, filePath))

  if (relativePath.startsWith('..') || relativePath.startsWith('/')) {
    return new Response('Forbidden', { status: 403 })
  }

  const fullPath = join(config.upload_dir, relativePath)
  if (!existsSync(fullPath)) {
    return new Response('Not found', { status: 404 })
  }

  const ext = path[path.length - 1]?.split('.').pop()?.toLowerCase() || ''
  const mimeTypes: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
  }

  const buffer = await readFile(fullPath)
  return new Response(buffer, {
    headers: {
      'Content-Type': mimeTypes[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
