function saveDescription(id) {
  var desc = document.getElementById('description').value
  var btn = document.getElementById('save-btn')
  btn.disabled = true
  btn.textContent = 'Saving…'

  fetch('/api/images/' + id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: desc }),
  })
    .then(function(r) { return r.json() })
    .then(function() {
      btn.textContent = 'Saved!'
      setTimeout(function() { btn.textContent = 'Save'; btn.disabled = false }, 2000)
    })
    .catch(function() {
      btn.textContent = 'Save'
      btn.disabled = false
    })
}

function deleteImage(id) {
  if (!confirm('Delete this image permanently?')) return
  fetch('/api/images/' + id, { method: 'DELETE' })
    .then(function(r) { return r.json() })
    .then(function(data) {
      if (data.success) window.location.href = '/?success=Deleted+successfully.'
    })
    .catch(function() {})
}
