from django.conf import settings
from django.db import models

from apps.calendar_master.models import ProcessType
from apps.events.models import CalendarEvent


class NotificationPreferences(models.Model):
    DIGEST_FREQUENCY_CHOICES = [
        ("realtime", "Realtime"),
        ("daily", "Daily"),
        ("weekly", "Weekly"),
    ]

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notification_preferences")
    email_enabled = models.BooleanField(default=True)
    in_app_enabled = models.BooleanField(default=True)
    reminder_days_default = models.PositiveIntegerField(default=3)
    digest_frequency = models.CharField(max_length=20, choices=DIGEST_FREQUENCY_CHOICES, default="realtime")
    notify_on_due_soon = models.BooleanField(default=True)
    process_types = models.ManyToManyField(ProcessType, blank=True, related_name="notification_preferences")
    quiet_hours_start = models.TimeField(null=True, blank=True)
    quiet_hours_end = models.TimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["user_id"]

    def __str__(self) -> str:
        return f"Notification preferences for {self.user.email}"


class WebhookSubscription(models.Model):
    name = models.CharField(max_length=120)
    target_url = models.URLField()
    event_types = models.JSONField(default=list, blank=True)
    secret = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_webhook_subscriptions",
    )
    last_tested_at = models.DateTimeField(null=True, blank=True)
    last_delivery_at = models.DateTimeField(null=True, blank=True)
    last_status_code = models.IntegerField(null=True, blank=True)
    last_error = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["is_active", "created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.name} -> {self.target_url}"


class NotificationItem(models.Model):
    TYPE_CHOICES = [
        ("event_change", "Event Change"),
        ("scheduler_digest", "Scheduler Digest"),
        ("system", "System"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notification_items",
    )
    event = models.ForeignKey(
        CalendarEvent,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notification_items",
    )
    notification_type = models.CharField(max_length=50, choices=TYPE_CHOICES, default="event_change")
    title = models.CharField(max_length=255)
    message = models.TextField()
    grouped_key = models.CharField(max_length=180, blank=True, default="")
    batch_count = models.PositiveIntegerField(default=1)
    is_read = models.BooleanField(default=False)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["user", "is_read", "created_at"]),
            models.Index(fields=["user", "grouped_key", "is_read"]),
        ]

    def __str__(self) -> str:
        return f"{self.user_id}:{self.notification_type}:{self.title}"
