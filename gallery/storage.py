"""
JSON file-based image store — transparent fallback when MySQL is unavailable.
Mirrors the Express/PHP/Next.js file-based storage exactly.
"""

import json
import os
from pathlib import Path
from threading import Lock
from datetime import datetime

DATA_FILE: Path | None = None
_lock = Lock()


def _get_data_file() -> Path:
    """Lazy-init the data file path."""
    global DATA_FILE
    if DATA_FILE is None:
        from django.conf import settings
        DATA_FILE = settings.BASE_DIR / 'data' / 'images.json'
    return DATA_FILE


def _read_store() -> list[dict]:
    """Read all records from JSON file."""
    path = _get_data_file()
    if not path.exists():
        return []
    try:
        data = path.read_text('utf-8')
        return json.loads(data) if data.strip() else []
    except (json.JSONDecodeError, OSError):
        return []


def _write_store(images: list[dict]) -> bool:
    """Write all records to JSON file."""
    path = _get_data_file()
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(images, indent=2, ensure_ascii=False), 'utf-8')
        return True
    except OSError:
        return False


def json_get_all() -> list[dict]:
    """Return all images sorted by created_at DESC."""
    with _lock:
        images = _read_store()
        images.sort(key=lambda x: x.get('created_at', ''), reverse=True)
        return images


def json_get_by_id(id_val) -> dict | None:
    """Get a single image by id."""
    with _lock:
        for img in _read_store():
            if str(img.get('id')) == str(id_val):
                return img
        return None


def json_insert(record: dict) -> dict | None:
    """Insert a new image record (auto-assigns id, timestamps)."""
    with _lock:
        images = _read_store()
        max_id = 0
        for img in images:
            try:
                max_id = max(max_id, int(img.get('id', 0)))
            except (ValueError, TypeError):
                pass
        now = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        record['id'] = str(max_id + 1)
        record['created_at'] = now
        record['updated_at'] = now
        images.append(record)
        if _write_store(images):
            return record
        return None


def json_update(id_val, data: dict) -> dict | None:
    """Update an existing image record."""
    with _lock:
        images = _read_store()
        for img in images:
            if str(img.get('id')) == str(id_val):
                img.update(data)
                img['updated_at'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                if _write_store(images):
                    return img
                return None
        return None


def json_delete(id_val) -> bool:
    """Delete an image record by id."""
    with _lock:
        images = _read_store()
        before = len(images)
        images = [img for img in images if str(img.get('id')) != str(id_val)]
        if len(images) == before:
            return False
        return _write_store(images)


def json_get_stats() -> dict:
    """Return image count and total size."""
    with _lock:
        images = _read_store()
        count = len(images)
        total_size = sum(int(img.get('file_size', 0) or 0) for img in images)
        return {'count': count, 'total_size': total_size}
