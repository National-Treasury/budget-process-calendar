from django.contrib import admin

from apps.templates.models import EventTemplate


@admin.register(EventTemplate)
class EventTemplateAdmin(admin.ModelAdmin):
    list_display = ["name", "is_active", "default_status", "default_reminder_days", "created_at"]
    list_filter = ["is_active", "default_status", "created_at"]
    search_fields = ["name", "title_template", "description"]
