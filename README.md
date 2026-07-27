# Image Gallery — Django

Python Django application with ORM, admin interface, and file-based fallback.

## Stack

- **Framework:** Django 5
- **Styling:** Tailwind CSS v4 (via CDN in templates)
- **Database:** MySQL (primary) / `data/images.json` (fallback)
- **Libraries:** Pillow (image dimensions), mysqlclient, python-dotenv

## Getting Started

```bash
# Create virtual environment
python -m venv .venv
.venv\Scripts\activate   # Windows
source .venv/bin/activate # macOS/Linux

# Install dependencies
pip install -r requirements.txt

# Run migrations and start
python manage.py runserver 3000
```

Open http://localhost:3000

## Architecture

- **Django app** `gallery/` contains models, views, templates, and API endpoints
- **URL routing** in `config/urls.py` — page routes + API routes
- **Templates** in `gallery/templates/gallery/` — server-rendered HTML with Django template language
- **Database model** `Image` in `gallery/models.py` — maps to the shared `images` schema
- **JSON fallback** synchronized via `threading.Lock` for thread safety
- **Image serving** via Django view at `/uploads/<path>` with directory traversal protection
- **Management command** `python manage.py syncdata` to migrate between MySQL and JSON store

### Notable Patterns

- MySQL schema is defined through Django ORM migrations (not raw SQL)
- When MySQL is unavailable, all operations fall through to JSON file storage transparently
- Pillow extracts image dimensions after upload
- UUID filenames via Python's `uuid.uuid4()`

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4` | MySQL connection |
| `APP_ENV` | `production` | Set to `development` for dev mode badge |
| `APP_NAME` | `Gallery` | Site title |
| `UPLOAD_MAX_SIZE` | `16M` | Max upload size |
| `SECRET_KEY` | *(auto-generated)* | Django secret key |

## Scripts

| Command | Description |
|---------|-------------|
| `python manage.py runserver` | Development server |
| `python manage.py migrate` | Apply database migrations |
| `python manage.py syncdata` | Sync data between MySQL and JSON store |
