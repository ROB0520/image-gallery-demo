from django.db import models


class Image(models.Model):
    """
    Image record — mirrors the schema used by Express/Next.js/PHP versions.
    """
    filename = models.CharField(max_length=255, unique=True)
    original_name = models.CharField(max_length=255)
    description = models.TextField(null=True, blank=True)
    mime_type = models.CharField(max_length=127, default='image/jpeg')
    file_size = models.PositiveIntegerField(default=0)
    width = models.PositiveIntegerField(null=True, blank=True)
    height = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'images'
        ordering = ['-created_at']

    def __str__(self):
        return self.original_name
