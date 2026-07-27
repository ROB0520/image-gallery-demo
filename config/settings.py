"""
Django settings for Image Gallery.

Reads configuration from environment variables matching the other app versions:
  DATABASE_URL     MySQL connection string (optional — leave empty/unset for JSON-only mode)
  APP_ENV          production | development
  APP_NAME         Site title
  UPLOAD_MAX_SIZE  Max upload size string (e.g. 16M)
  SECRET_KEY       Django secret key
  DEBUG            True/False

When DATABASE_URL is not set, the app runs in JSON-only mode:
no database is needed and all data is stored in data/images.json.
"""

import os
from pathlib import Path
from urllib.parse import urlparse

import dotenv

# ── Load .env file ─────────────────────────────────────

dotenv.load_dotenv()

# ── Build paths ────────────────────────────────────────

BASE_DIR = Path(__file__).resolve().parent.parent

# ── Config (mirrors Express/PHP/Next.js versions) ──────

APP_ENV = os.getenv('APP_ENV', 'production')
APP_NAME = os.getenv('APP_NAME', 'Gallery')
UPLOAD_MAX_SIZE = os.getenv('UPLOAD_MAX_SIZE', '16M')
DATABASE_URL = os.getenv('DATABASE_URL')

# ── Security ───────────────────────────────────────────

SECRET_KEY = os.getenv('SECRET_KEY', 'django-insecure-default-dev-key')
DEBUG = os.getenv('DEBUG', 'False').lower() in ('true', '1', 'yes')
ALLOWED_HOSTS = ['*'] if DEBUG else os.getenv('ALLOWED_HOSTS', '*').split(',')

# ── Apps ───────────────────────────────────────────────

INSTALLED_APPS = [
    'django.contrib.contenttypes',
    'django.contrib.staticfiles',
    'gallery',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

# ── Templates ──────────────────────────────────────────

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
            ],
        },
    },
]

# ── WSGI / ASGI ────────────────────────────────────────

WSGI_APPLICATION = 'config.wsgi.application'

# ── Database ───────────────────────────────────────────

# If DATABASE_URL is not set or empty, the app runs in JSON-only mode
# (no database required). _db_ready() checks this flag before attempting
# any connection, so the app works out-of-the-box with zero config.
HAS_DATABASE = bool(DATABASE_URL)

if HAS_DATABASE:
    _db_url = urlparse(DATABASE_URL)
    _db_scheme = _db_url.scheme or 'mysql'
    _db_host = _db_url.hostname or 'db'
    _db_port = _db_url.port or 3306
    _db_user = _db_url.username or 'gallery_user'
    _db_pass = (_db_url.password or 'gallery_pass')
    _db_name = _db_url.path.lstrip('/').split('?')[0] or 'gallery'
    _db_charset = 'utf8mb4'

    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.mysql',
            'NAME': _db_name,
            'USER': _db_user,
            'PASSWORD': _db_pass,
            'HOST': _db_host,
            'PORT': _db_port,
            'OPTIONS': {
                'charset': _db_charset,
                'connect_timeout': 5,
            },
        }
    }
else:
    # Placeholder database — never actually used because _db_ready()
    # returns False immediately when HAS_DATABASE is False, routing
    # all operations to the JSON file fallback.
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': ':memory:',
        }
    }

# ── Internationalization ───────────────────────────────

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = False
USE_TZ = False  # Match other apps (store naive datetimes)

# ── Static files ───────────────────────────────────────

STATIC_URL = 'static/'
STATICFILES_DIRS = [BASE_DIR / 'gallery' / 'static']

# ── Media / Uploads ────────────────────────────────────

MEDIA_URL = '/uploads/'
MEDIA_ROOT = BASE_DIR / 'uploads'

# ── Default primary key ────────────────────────────────

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# ── Upload size limit ──────────────────────────────────

DATA_UPLOAD_MAX_MEMORY_SIZE = 20 * 1024 * 1024  # 20 MB for form data

# ── Dev mode banner ────────────────────────────────────

if APP_ENV == 'development':
    print('⚙️  Dev mode enabled')
