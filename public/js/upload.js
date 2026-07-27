document.addEventListener('DOMContentLoaded', function() {
  var form = document.getElementById('upload-form')
  if (!form) return

  var submitBtn = document.getElementById('submit-btn')
  var btnText = document.getElementById('btn-text')
  var fileInput = document.getElementById('image')
  var descInput = document.getElementById('description')

  form.addEventListener('submit', function(e) {
    e.preventDefault()

    var file = fileInput.files[0]
    if (!file) return

    submitBtn.disabled = true
    btnText.textContent = 'Uploading…'

    var formData = new FormData()
    formData.append('image', file)
    formData.append('description', descInput.value)

    fetch('/api/images', { method: 'POST', body: formData })
      .then(function(r) { return r.json() })
      .then(function(data) {
        if (data.id) {
          window.location.href = '/?success=Uploaded+successfully.'
        } else {
          window.location.href = '/upload?error=' + encodeURIComponent(data.error || 'Upload failed.')
        }
      })
      .catch(function() {
        window.location.href = '/upload?error=Upload+failed.'
      })
  })
})
