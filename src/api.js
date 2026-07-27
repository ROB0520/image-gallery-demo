const API_BASE = '/api';

export async function fetchImages() {
  const res = await fetch(`${API_BASE}/images`);
  if (!res.ok) throw new Error('Failed to fetch images');
  return res.json();
}

export async function fetchImage(id) {
  const res = await fetch(`${API_BASE}/images/${id}`);
  if (!res.ok) throw new Error('Image not found');
  return res.json();
}

export async function fetchStats() {
  const res = await fetch(`${API_BASE}/stats`);
  if (!res.ok) throw new Error('Failed to fetch stats');
  return res.json();
}

export async function uploadImage(formData) {
  const res = await fetch(`${API_BASE}/images`, {
    method: 'POST',
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  return data;
}

export async function updateImage(id, description) {
  const res = await fetch(`${API_BASE}/images/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Update failed');
  return data;
}

export async function deleteImage(id) {
  const res = await fetch(`${API_BASE}/images/${id}`, {
    method: 'DELETE',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Delete failed');
  return data;
}
