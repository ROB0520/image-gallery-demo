"""
Root URL configuration.
"""
from django.urls import path, include

urlpatterns = [
    path('', include('gallery.urls')),
]
