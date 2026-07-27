function deleteImage(id, btn) {
  if (!confirm('Delete this image?')) return
  fetch('/api/images/' + id, { method: 'DELETE' })
    .then(function(r) { return r.json() })
    .then(function(data) {
      if (data.success) {
        // Remove the card from the DOM
        var card = btn.closest('.group')
        if (card) card.remove()
        window.location.href = '/?success=Deleted+successfully.'
      }
    })
    .catch(function() {})
}
