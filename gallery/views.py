"""
Image Gallery — Views

Provides both:
1. JSON API endpoints (matching Express/Next.js backends)
2. Server-rendered HTML pages (matching PHP version)

All operations fall back to JSON file storage when MySQL is unavailable.
"""

import os
import uuid
from pathlib import Path
from datetime import datetime

from django.conf import settings
from django.db import connection, DatabaseError
from django.db.models import Sum, Count
from django.http import JsonResponse, HttpResponse, Http404
from django.shortcuts import render, redirect
from django.views.decorators.csrf import csrf_exempt

from .models import Image
from .storage import (
    json_get_all, json_get_by_id, json_insert,
    json_update, json_delete, json_get_stats,
)
from .utils import parse_size, format_bytes, get_year_month_dir


# ── DB health check ───────────────────────────────────

def _db_ready() -> bool:
    """Check if the database is accessible.

    Returns False immediately when DATABASE_URL was not configured
    (JSON-only mode), avoiding any wasted connection attempt.
    """
    if not settings.HAS_DATABASE:
        return False
    try:
        connection.ensure_connection()
        return True
    except DatabaseError:
        return False


# ── Helpers ────────────────────────────────────────────

def _image_to_dict(img: Image) -> dict:
    """Convert an ORM Image to a plain dict matching the JSON schema."""
    return {
        'id': str(img.id),
        'filename': img.filename,
        'original_name': img.original_name,
        'description': img.description,
        'mime_type': img.mime_type,
        'file_size': img.file_size,
        'width': img.width,
        'height': img.height,
        'created_at': img.created_at.strftime('%Y-%m-%d %H:%M:%S') if img.created_at else '',
        'updated_at': img.updated_at.strftime('%Y-%m-%d %H:%M:%S') if img.updated_at else '',
    }


def _get_all_images():
    """Get all images from DB (preferred) or JSON fallback."""
    if _db_ready():
        try:
            return [_image_to_dict(img) for img in Image.objects.all()]
        except DatabaseError:
            pass
    return json_get_all()


def _get_image_by_id(id_val):
    """Get a single image by id."""
    if _db_ready():
        try:
            img = Image.objects.filter(id=id_val).first()
            if img:
                return _image_to_dict(img)
            return None
        except DatabaseError:
            pass
    return json_get_by_id(id_val)


def _insert_image(data: dict) -> dict | None:
    """Insert a new image record."""
    if _db_ready():
        try:
            img = Image.objects.create(**data)
            return _image_to_dict(img)
        except DatabaseError:
            pass
    return json_insert(data)


def _update_image(id_val, data: dict) -> dict | None:
    """Update an existing image record."""
    if _db_ready():
        try:
            updated = Image.objects.filter(id=id_val).update(**data)
            if updated:
                img = Image.objects.get(id=id_val)
                return _image_to_dict(img)
            return None
        except DatabaseError:
            pass
    return json_update(id_val, data)


def _delete_image(id_val) -> tuple[bool, str | None]:
    """
    Delete an image record. Returns (success, filename_to_delete).
    The caller is responsible for removing the physical file.
    """
    filename = None

    if _db_ready():
        try:
            img = Image.objects.filter(id=id_val).first()
            if img:
                filename = img.filename
                img.delete()
                return True, filename
            return False, None
        except DatabaseError:
            pass

    # JSON fallback — resolve filename before deleting
    img = json_get_by_id(id_val)
    if not img:
        return False, None
    filename = img.get('filename')
    json_delete(id_val)
    return True, filename


def _get_stats():
    """Get image count and total size."""
    if _db_ready():
        try:
            stats = Image.objects.aggregate(
                count=Count('id'),
                total_size=Sum('file_size'),
            )
            return {
                'count': stats['count'] or 0,
                'total_size': stats['total_size'] or 0,
            }
        except DatabaseError:
            pass
    return json_get_stats()


def _delete_file(filename: str) -> None:
    """Delete a physical upload file."""
    if not filename:
        return
    path = Path(settings.MEDIA_ROOT) / filename
    try:
        if path.exists():
            path.unlink()
    except OSError:
        pass


def _save_upload(file) -> tuple[str, str, str]:
    """
    Save an uploaded file to disk using year/month directory structure.
    Returns (relative_path, year_month_relative, filename_with_ext).
    """
    ym = get_year_month_dir()
    ext = file.name.rsplit('.', 1)[-1].lower() if '.' in file.name else 'jpg'
    unique_name = f'{uuid.uuid4()}.{ext}'
    relative_path = f'{ym["relative"]}/{unique_name}'

    dest_dir = Path(settings.MEDIA_ROOT) / ym['year'] / ym['month']
    dest_dir.mkdir(parents=True, exist_ok=True)

    with open(dest_dir / unique_name, 'wb+') as f:
        for chunk in file.chunks():
            f.write(chunk)

    return relative_path, ym['relative'], unique_name


def _get_image_dimensions(file_path: Path) -> tuple:
    """Extract image width and height."""
    try:
        from PIL import Image as PILImage
        with PILImage.open(file_path) as img:
            return img.width, img.height
    except Exception:
        return None, None


# ═══════════════════════════════════════════════════════
# API VIEWS (JSON)
# ═══════════════════════════════════════════════════════

def api_config(request):
    """GET /api/config — expose app configuration."""
    return JsonResponse({
        'app_name': settings.APP_NAME,
        'app_env': settings.APP_ENV,
        'db_ready': _db_ready(),
    })


@csrf_exempt
def api_images_list(request):
    """
    GET  /api/images/   — list all images
    POST /api/images/   — upload a new image
    """
    if request.method == 'GET':
        return JsonResponse(_get_all_images(), safe=False)

    if request.method == 'POST':
        return _handle_api_upload(request)

    return JsonResponse({'error': 'Method not allowed'}, status=405)


def _handle_api_upload(request):
    """Handle image upload via API (POST /api/images/)."""
    if 'image' not in request.FILES:
        return JsonResponse({'error': 'No file received.'}, status=400)

    file = request.FILES['image']
    description = request.POST.get('description', '').strip()

    # Validate file type
    allowed_types = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if file.content_type not in allowed_types:
        ext = file.name.rsplit('.', 1)[-1].lower() if '.' in file.name else ''
        ext_map = {'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png',
                    'gif': 'image/gif', 'webp': 'image/webp'}
        if ext_map.get(ext) not in allowed_types:
            return JsonResponse({'error': 'Invalid type. Allowed: JPG, PNG, GIF, WebP.'}, status=400)

    # Validate file size
    max_bytes = parse_size(settings.UPLOAD_MAX_SIZE)
    if file.size > max_bytes:
        return JsonResponse({'error': f'File too large. Max: {settings.UPLOAD_MAX_SIZE}.'}, status=400)

    # Save file to disk
    try:
        relative_path, _, _ = _save_upload(file)
    except OSError as e:
        return JsonResponse({'error': f'Failed to save file: {e}'}, status=500)

    # Get dimensions
    full_path = Path(settings.MEDIA_ROOT) / relative_path
    width, height = _get_image_dimensions(full_path)

    # Store metadata
    record_data = {
        'filename': relative_path,
        'original_name': file.name,
        'description': description or None,
        'mime_type': file.content_type or 'image/jpeg',
        'file_size': file.size,
        'width': width,
        'height': height,
    }

    record = _insert_image(record_data)
    if record is None:
        _delete_file(relative_path)
        return JsonResponse({'error': 'Failed to store metadata.'}, status=500)

    return JsonResponse(record, status=201)


@csrf_exempt
def api_image(request, id):
    """
    GET    /api/images/:id  — get single image
    PUT    /api/images/:id  — update description
    DELETE /api/images/:id  — delete image
    """
    if request.method == 'GET':
        img = _get_image_by_id(id)
        if img is None:
            return JsonResponse({'error': 'Not found'}, status=404)
        return JsonResponse(img)

    if request.method == 'PUT':
        import json
        try:
            body = json.loads(request.body)
        except json.JSONDecodeError:
            return JsonResponse({'error': 'Invalid JSON'}, status=400)

        desc = body.get('description', '').strip() or None
        updated = _update_image(id, {'description': desc})
        if updated is None:
            return JsonResponse({'error': 'Not found'}, status=404)
        return JsonResponse(updated)

    if request.method == 'DELETE':
        success, filename = _delete_image(id)
        if not success:
            return JsonResponse({'error': 'Not found'}, status=404)
        _delete_file(filename)
        return JsonResponse({'success': True})

    return JsonResponse({'error': 'Method not allowed'}, status=405)


def api_stats(request):
    """GET /api/stats — get image statistics."""
    return JsonResponse(_get_stats())


# ═══════════════════════════════════════════════════════
# PAGE VIEWS (Server-rendered HTML)
# ═══════════════════════════════════════════════════════

def gallery_list(request):
    """GET / — Gallery homepage with image grid."""
    images = _get_all_images()
    stats = _get_stats()
    db_ready = _db_ready()

    flash_type = request.GET.get('success') and 'success' or request.GET.get('error') and 'error'
    flash_message = request.GET.get('success') or request.GET.get('error')

    ctx = {
        'app_name': settings.APP_NAME,
        'app_env': settings.APP_ENV,
        'db_ready': db_ready,
        'images': images,
        'stats': stats,
        'flash': {'type': flash_type, 'message': flash_message} if flash_type else None,
    }
    return render(request, 'gallery/list.html', ctx)


def upload_page(request):
    """GET /upload/ — Upload form page."""
    stats = _get_stats()
    db_ready = _db_ready()

    flash_type = request.GET.get('success') and 'success' or request.GET.get('error') and 'error'
    flash_message = request.GET.get('success') or request.GET.get('error')

    ctx = {
        'app_name': settings.APP_NAME,
        'app_env': settings.APP_ENV,
        'db_ready': db_ready,
        'stats': stats,
        'upload_max': settings.UPLOAD_MAX_SIZE,
        'flash': {'type': flash_type, 'message': flash_message} if flash_type else None,
    }
    return render(request, 'gallery/upload.html', ctx)


@csrf_exempt
def upload_submit(request):
    """POST /upload/ — Handle upload form submission (traditional POST, not API)."""
    if request.method != 'POST':
        return redirect('/upload/')

    if 'image' not in request.FILES:
        return redirect('/upload/?error=No+file+received.')

    file = request.FILES['image']
    description = request.POST.get('description', '').strip()

    # Validate type
    allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if file.content_type not in allowed:
        return redirect('/upload/?error=Invalid+type.+Allowed:+JPG,+PNG,+GIF,+WebP.')

    # Validate size
    max_bytes = parse_size(settings.UPLOAD_MAX_SIZE)
    if file.size > max_bytes:
        return redirect(f'/upload/?error=File+too+large.+Max:+{settings.UPLOAD_MAX_SIZE}.')

    try:
        relative_path, _, _ = _save_upload(file)
    except OSError:
        return redirect('/upload/?error=Failed+to+save+file.')

    full_path = Path(settings.MEDIA_ROOT) / relative_path
    width, height = _get_image_dimensions(full_path)

    record_data = {
        'filename': relative_path,
        'original_name': file.name,
        'description': description or None,
        'mime_type': file.content_type or 'image/jpeg',
        'file_size': file.size,
        'width': width,
        'height': height,
    }

    record = _insert_image(record_data)
    if record is None:
        _delete_file(relative_path)
        return redirect('/upload/?error=Failed+to+store+metadata.')

    return redirect('/?success=Uploaded+successfully.')


def view_page(request, id):
    """GET /view/<id>/ — Single image detail page."""
    img = _get_image_by_id(id)
    stats = _get_stats()
    db_ready = _db_ready()

    flash_type = request.GET.get('success') and 'success' or request.GET.get('error') and 'error'
    flash_message = request.GET.get('success') or request.GET.get('error')

    if img is None:
        ctx = {
            'app_name': settings.APP_NAME,
            'app_env': settings.APP_ENV,
            'db_ready': db_ready,
            'stats': stats,
            'not_found': True,
            'flash': {'type': flash_type, 'message': flash_message} if flash_type else None,
        }
        return render(request, 'gallery/view.html', ctx)

    ctx = {
        'app_name': settings.APP_NAME,
        'app_env': settings.APP_ENV,
        'db_ready': db_ready,
        'stats': stats,
        'img': img,
        'not_found': False,
        'format_bytes': format_bytes,
        'flash': {'type': flash_type, 'message': flash_message} if flash_type else None,
    }
    return render(request, 'gallery/view.html', ctx)


@csrf_exempt
def update_submit(request, id):
    """POST /view/<id>/update/ — Handle description update form submission."""
    if request.method != 'POST':
        return redirect(f'/view/{id}/')

    desc = request.POST.get('description', '').strip() or None
    updated = _update_image(id, {'description': desc})
    if updated is None:
        return redirect(f'/view/{id}/?error=Not+found.')

    return redirect(f'/view/{id}/?success=Updated.')


@csrf_exempt
def delete_submit(request, id):
    """POST /view/<id>/delete/ — Handle delete form submission."""
    if request.method != 'POST':
        return redirect('/')

    success, filename = _delete_image(id)
    if not success:
        return redirect('/?error=Not+found.')

    _delete_file(filename)
    return redirect('/?success=Deleted.')


# ═══════════════════════════════════════════════════════
# FILE SERVING (mirrors Next.js /api/uploads/[...path])
# ═══════════════════════════════════════════════════════

def serve_upload(request, file_path):
    """
    GET /uploads/<path> — serve an uploaded file.

    Mirrors the Next.js app's api/uploads/[...path]/route.ts behavior:
    validates the path to prevent directory traversal, maps extensions
    to MIME types, and sets immutable cache headers.
    """
    import os as _os
    from pathlib import Path as _Path

    # Prevent directory traversal
    full_path = _Path(settings.MEDIA_ROOT) / file_path
    full_path = full_path.resolve()
    media_root = _Path(settings.MEDIA_ROOT).resolve()

    if not str(full_path).startswith(str(media_root)):
        raise Http404('Forbidden')

    if not full_path.exists() or not full_path.is_file():
        raise Http404('Not found')

    # Map extension to MIME type
    ext = file_path.rsplit('.', 1)[-1].lower() if '.' in file_path else ''
    mime_map = {
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'png': 'image/png',
        'gif': 'image/gif',
        'webp': 'image/webp',
        'svg': 'image/svg+xml',
    }
    content_type = mime_map.get(ext, 'application/octet-stream')

    with open(full_path, 'rb') as f:
        data = f.read()

    return HttpResponse(data, content_type=content_type, headers={
        'Cache-Control': 'public, max-age=31536000, immutable',
    })
