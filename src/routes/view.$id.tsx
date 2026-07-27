import { useState, useEffect } from 'react'
import { Link, createFileRoute, useNavigate, useParams } from '@tanstack/react-router'

interface ImageRecord {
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

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const pow = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3)
  return (bytes / Math.pow(1024, pow)).toFixed(pow > 0 ? 2 : 0) + ' ' + units[pow]
}

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr.replace(' ', 'T'))
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export const Route = createFileRoute('/view/$id')({
  component: ViewPage,
})

function ViewPage() {
  const { id } = useParams({ from: Route.id })
  const navigate = useNavigate()
  const [img, setImg] = useState<ImageRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    fetch(`/api/images/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error('Not found')
        return r.json()
      })
      .then((data) => {
        setImg(data)
        setDescription(data.description || '')
      })
      .catch(() => setImg(null))
      .finally(() => setLoading(false))
  }, [id])

  const handleDelete = async () => {
    if (!confirm('Delete this image permanently?')) return
    try {
      const res = await fetch(`/api/images/${id}`, { method: 'DELETE' })
      if (res.ok) navigate({ to: '/', search: { success: 'Deleted.' }, replace: true })
    } catch { /* ignore */ }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch(`/api/images/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description }),
      })
      if (res.ok) {
        const updated = await res.json()
        setImg(updated)
        navigate({ to: '/view/$id', params: { id }, search: { success: 'Updated.' }, replace: true })
      }
    } catch { /* ignore */ }
    setSaving(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!img) {
    return (
      <div className="text-center py-24">
        <svg className="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 className="text-xl font-semibold text-gray-400 mb-1">Image not found</h2>
        <p className="text-gray-400 mb-6">This image may have been deleted.</p>
        <Link to="/" className="text-brand-600 hover:text-brand-700 font-medium text-sm no-underline">&larr; Back to Gallery</Link>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-gray-600 transition-colors no-underline">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Gallery
        </Link>
        <button
          onClick={handleDelete}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Delete
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="bg-black/5 flex items-center justify-center p-2">
          <img
            src={`/api/uploads/${img.filename}`}
            alt={img.original_name}
            className="max-w-full max-h-[60vh] object-contain rounded-lg"
            onError={(e) => {
              (e.target as HTMLImageElement).outerHTML = "<div class='py-16 text-gray-400 text-sm'>Image unavailable</div>"
            }}
          />
        </div>

        <div className="p-6">
          <h1 className="text-xl font-bold text-gray-900 mb-4">{img.original_name}</h1>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <div>
              <span className="block text-xs text-gray-400 uppercase tracking-wide mb-0.5">Size</span>
              <span className="text-sm font-medium">{formatBytes(Number(img.file_size))}</span>
            </div>
            <div>
              <span className="block text-xs text-gray-400 uppercase tracking-wide mb-0.5">Dimensions</span>
              <span className="text-sm font-medium">{img.width || '?'} &times; {img.height || '?'} px</span>
            </div>
            <div>
              <span className="block text-xs text-gray-400 uppercase tracking-wide mb-0.5">Type</span>
              <span className="text-sm font-medium">{img.mime_type}</span>
            </div>
            <div>
              <span className="block text-xs text-gray-400 uppercase tracking-wide mb-0.5">Uploaded</span>
              <span className="text-sm font-medium">{formatDate(img.created_at)}</span>
            </div>
          </div>

          <hr className="border-gray-100 mb-5" />

          <form onSubmit={handleUpdate}>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
            <div className="flex gap-2">
              <textarea
                name="description"
                id="description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-colors"
                placeholder="Add a description…"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors self-start shadow-sm disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
