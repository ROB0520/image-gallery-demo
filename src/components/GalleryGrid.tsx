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
  images: ImageRecord[]
}

export default function GalleryGrid({ images }: Props) {
  const [items, setItems] = useState(images)

  const handleDelete = async (id: string, filename: string, e: React.MouseEvent) => {
    e.preventDefault()
    if (!confirm('Delete this image?')) return
    const res = await fetch(`/api/images/${id}`, { method: 'DELETE' })
    if (res.ok) {
      setItems((prev) => prev.filter((img) => img.id !== id))
    }
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <svg className="w-16 h-16 text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <h2 className="text-xl font-semibold text-gray-500 mb-2">No images yet</h2>
        <p className="text-gray-400 mb-6">Upload your first image to get started.</p>
        <a
          href="/upload"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 text-white font-medium rounded-lg hover:bg-brand-700 transition-colors shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Upload Image
        </a>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {items.map((img) => (
        <a
          key={img.id}
          href={`/view/${img.id}`}
          className="group bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-all"
        >
          <div className="aspect-[4/3] overflow-hidden bg-gray-100">
            <img
              src={`/api/uploads/${img.filename}`}
              alt={img.original_name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
            />
          </div>
          <div className="p-3">
            <p className="text-sm font-medium text-gray-800 truncate">{img.original_name}</p>
            <p className="text-xs text-gray-400 mt-1">{formatBytes(img.file_size)}</p>
          </div>
          <div className="px-3 pb-3 flex justify-end">
            <button
              onClick={(e) => handleDelete(img.id, img.filename, e)}
              className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
              title="Delete"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </a>
      ))}
    </div>
  )
}
