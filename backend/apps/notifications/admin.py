from django.contrib import admin

from apps.notifications.models import NotificationItem, NotificationPreferences, WebhookSubscription


@admin.register(NotificationPreferences)
class NotificationPreferencesAdmin(admin.ModelAdmin):
    list_display = [
        "user",
        "email_enabled",
        "in_app_enabled",
        "reminder_days_default",
        "digest_frequency",
        "updated_at",
    ]


@admin.register(WebhookSubscription)
class WebhookSubscriptionAdmin(admin.ModelAdmin):
    list_display = ["name", "target_url", "is_active", "last_status_code", "last_delivery_at", "created_at"]
    search_fields = ["name", "target_url"]
    list_filter = ["is_active", "created_at", "updated_at"]


@admin.register(NotificationItem)
class NotificationItemAdmin(admin.ModelAdmin):
    list_display = ["user", "notification_type", "title", "batch_count", "is_read", "created_at"]
    search_fields = ["title", "message", "grouped_key", "user__email"]
    list_filter = ["notification_type", "is_read", "created_at", "updated_at"]
