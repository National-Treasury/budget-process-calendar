from django.urls import path
from rest_framework.routers import DefaultRouter

from apps.templates.views import EventTemplateViewSet, apply_template, preview_template


router = DefaultRouter(trailing_slash=False)
router.register("templates", EventTemplateViewSet, basename="template")

urlpatterns = [
    path("templates/<int:pk>/apply", apply_template, name="template-apply"),
    path("templates/<int:pk>/preview", preview_template, name="template-preview"),
] + router.urls
