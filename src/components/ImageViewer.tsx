import { useState } from 'react'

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
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${Number.parseFloat((bytes / k ** i).toFixed(1))} ${sizes[i]}`
}

interface Props {
  image: ImageRecord
}

export default function ImageViewer({ image }: Props) {
  const [description, setDescription] = useState(image.description || '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch(`/api/images/${image.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description }),
      })
      if (res.ok) {
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Delete this image?')) return
    const res = await fetch(`/api/images/${image.id}`, { method: 'DELETE' })
    if (res.ok) {
      window.location.href = '/?success=Deleted+successfully.'
    }
  }

  // Format created_at nicely
  const formattedDate = new Date(image.created_at.replace(' ', 'T') + 'Z').toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <a
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors no-underline"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Gallery
        </a>
        <button
          onClick={handleDelete}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Delete
        </button>
      </div>

      {/* Image */}
      <div className="bg-black/5 rounded-xl overflow-hidden flex items-center justify-center mb-6">
        <img
          src={`/api/uploads/${image.filename}`}
          alt={image.original_name}
          className="max-w-full max-h-[60vh] object-contain"
        />
      </div>

      {/* Metadata */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg border border-gray-100 p-3">
          <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Size</p>
          <p className="text-sm font-medium text-gray-800">{formatBytes(image.file_size)}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-100 p-3">
          <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Dimensions</p>
          <p className="text-sm font-medium text-gray-800">
            {image.width && image.height ? `${image.width} × ${image.height}` : '—'}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-gray-100 p-3">
          <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Type</p>
          <p className="text-sm font-medium text-gray-800">{image.mime_type}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-100 p-3">
          <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Uploaded</p>
          <p className="text-sm font-medium text-gray-800">{formattedDate}</p>
        </div>
      </div>

      {/* Description */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
          Description
        </label>
        <textarea
          id="description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-colors mb-3"
          placeholder="Add a description…"
        />
        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving…' : saved ? 'Saved!' : 'Save'}
          </button>
          {saved && <span className="text-sm text-green-600">Description updated.</span>}
        </div>
      </div>
    </div>
  )
}
