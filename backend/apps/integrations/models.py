from __future__ import annotations

import secrets

from django.conf import settings
from django.db import models


def generate_ics_token() -> str:
    return secrets.token_urlsafe(32)


class IntegrationSettings(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="integration_settings",
    )
    ics_token = models.CharField(max_length=120, unique=True, default=generate_ics_token)
    microsoft_connected = models.BooleanField(default=False)
    microsoft_account_email = models.EmailField(blank=True)
    microsoft_access_token_encrypted = models.TextField(blank=True)
    microsoft_refresh_token_encrypted = models.TextField(blank=True)
    microsoft_token_expires_at = models.DateTimeField(null=True, blank=True)
    teams_notifications_enabled = models.BooleanField(default=False)
    teams_webhook_url = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["user_id"]
        indexes = [
            models.Index(fields=["ics_token"]),
            models.Index(fields=["microsoft_connected"]),
            models.Index(fields=["teams_notifications_enabled"]),
        ]

    def __str__(self) -> str:
        return f"Integrations for {self.user.email}"


class OutlookEventMapping(models.Model):
    integration_settings = models.ForeignKey(
        IntegrationSettings,
        on_delete=models.CASCADE,
        related_name="outlook_event_mappings",
    )
    calendar_event = models.ForeignKey(
        "events.CalendarEvent",
        on_delete=models.CASCADE,
        related_name="outlook_event_mappings",
    )
    external_event_id = models.CharField(max_length=255)
    last_synced_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-last_synced_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["integration_settings", "calendar_event"],
                name="integrations_outlook_mapping_unique",
            ),
        ]
        indexes = [
            models.Index(fields=["external_event_id"]),
        ]

    def __str__(self) -> str:
        return f"Outlook mapping event={self.calendar_event_id} external={self.external_event_id}"
