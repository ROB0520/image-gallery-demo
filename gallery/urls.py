"""
URL patterns for the gallery app — API + page routes.
"""
from django.urls import path
from . import views

urlpatterns = [
    # ── API endpoints (JSON) ──────────────────────
    path('api/config/', views.api_config, name='api-config'),
    path('api/stats/', views.api_stats, name='api-stats'),
    path('api/images/', views.api_images_list, name='api-images-list'),
    path('api/images/<str:id>/', views.api_image, name='api-image'),

    # ── Page routes (HTML) ────────────────────────
    path('', views.gallery_list, name='gallery-list'),
    path('upload/', views.upload_page, name='upload-page'),
    path('upload/submit/', views.upload_submit, name='upload-submit'),
    path('view/<str:id>/', views.view_page, name='view-page'),
    path('view/<str:id>/update/', views.update_submit, name='update-submit'),
    path('view/<str:id>/delete/', views.delete_submit, name='delete-submit'),

    # ── Uploaded file serving ─────────────────────
    # Serves files via a view instead of relying on static() helper
    # (which only works in DEBUG mode). Mirrors the Next.js app's
    # api/uploads/[...path]/route.ts pattern.
    path('uploads/<path:file_path>', views.serve_upload, name='serve-upload'),
]
