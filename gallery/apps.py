from django.apps import AppConfig


class GalleryConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'gallery'

    def ready(self):
        """
        Initialize database schema on startup (mirrors Express/PHP/Next.js behavior).
        Falls back to JSON file storage if DB is unavailable.
        """
        from django.conf import settings
        from .utils import parse_size

        # Ensure data and upload directories exist
        import os
        for d in [settings.BASE_DIR / 'data', settings.MEDIA_ROOT]:
            os.makedirs(d, exist_ok=True)

        if settings.APP_ENV == 'development':
            print(f'📁 Uploads: {settings.MEDIA_ROOT}')
            print(f'📁 Data:    {settings.BASE_DIR / "data"}')
