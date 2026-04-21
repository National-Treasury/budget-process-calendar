from django.contrib import admin

from apps.integrations.models import IntegrationSettings, OutlookEventMapping


@admin.register(IntegrationSettings)
class IntegrationSettingsAdmin(admin.ModelAdmin):
    list_display = [
        "user",
        "microsoft_connected",
        "teams_notifications_enabled",
        "updated_at",
    ]
    search_fields = ["user__email", "microsoft_account_email"]
    list_filter = ["microsoft_connected", "teams_notifications_enabled", "updated_at"]
    readonly_fields = ["ics_token", "created_at", "updated_at"]


@admin.register(OutlookEventMapping)
class OutlookEventMappingAdmin(admin.ModelAdmin):
    list_display = ["id", "integration_settings", "calendar_event", "external_event_id", "last_synced_at"]
    search_fields = ["external_event_id", "calendar_event__title", "integration_settings__user__email"]
    list_filter = ["last_synced_at", "created_at"]
