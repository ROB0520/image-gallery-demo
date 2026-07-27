const BASE = '/api'

export async function fetchImages() {
  const res = await fetch(`${BASE}/images`)
  if (!res.ok) throw new Error('Failed to fetch images')
  return res.json()
}

export async function fetchImage(id: string | number) {
  const res = await fetch(`${BASE}/images/${id}`)
  if (!res.ok) throw new Error('Not found')
  return res.json()
}

export async function uploadImage(formData: FormData) {
  const res = await fetch(`${BASE}/images`, {
    method: 'POST',
    body: formData,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Upload failed' }))
    throw new Error(err.error)
  }
  return res.json()
}

export async function updateImage(id: string | number, description: string) {
  const res = await fetch(`${BASE}/images/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description }),
  })
  if (!res.ok) throw new Error('Update failed')
  return res.json()
}

export async function deleteImage(id: string | number) {
  const res = await fetch(`${BASE}/images/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error('Delete failed')
  return res.json()
}

export async function fetchConfig() {
  const res = await fetch(`${BASE}/config`)
  if (!res.ok) throw new Error('Failed to fetch config')
  return res.json()
}

export async function fetchStats() {
  const res = await fetch(`${BASE}/stats`)
  if (!res.ok) return { count: 0, total_size: 0 }
  return res.json()
}
