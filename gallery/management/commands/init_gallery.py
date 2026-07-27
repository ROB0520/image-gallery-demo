"""
Management command to initialize the gallery database schema.
Mirrors the auto-init behavior of Express/PHP/Next.js versions.

Usage: python manage.py init_gallery
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import connection, DatabaseError


class Command(BaseCommand):
    help = 'Initialize the gallery database schema'

    def handle(self, *args, **options):
        self.stdout.write('🔧 Initializing gallery schema...')

        try:
            connection.ensure_connection()
            self.stdout.write(self.style.SUCCESS('✅ MySQL connected'))
        except DatabaseError as e:
            self.stdout.write(self.style.WARNING(f'⚠️  MySQL unavailable — {e}'))
            self.stdout.write(self.style.WARNING('   Using JSON file storage fallback.'))
            return

        # The table is created by Django migrations, but we also ensure it
        # exists via raw SQL (matching the other apps' behavior).
        sql = """
            CREATE TABLE IF NOT EXISTS images (
                id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                filename VARCHAR(255) NOT NULL UNIQUE,
                original_name VARCHAR(255) NOT NULL,
                description TEXT NULL,
                mime_type VARCHAR(127) NOT NULL DEFAULT 'image/jpeg',
                file_size INT UNSIGNED NOT NULL DEFAULT 0,
                width INT UNSIGNED NULL,
                height INT UNSIGNED NULL,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        """
        try:
            with connection.cursor() as cursor:
                cursor.execute(sql)
            self.stdout.write(self.style.SUCCESS('✅ Schema ready'))
        except DatabaseError as e:
            raise CommandError(f'Failed to initialize schema: {e}')
