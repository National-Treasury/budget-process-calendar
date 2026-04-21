from django.conf import settings
from django.db import models

from apps.calendar_master.models import ProcessOwner, ProcessType
from apps.events.models import CalendarEvent


class EventTemplate(models.Model):
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    title_template = models.CharField(max_length=255)
    default_process_type = models.ForeignKey(
        ProcessType,
        on_delete=models.PROTECT,
        related_name="event_templates",
        null=True,
        blank=True,
    )
    default_process_owner = models.ForeignKey(
        ProcessOwner,
        on_delete=models.PROTECT,
        related_name="event_templates",
        null=True,
        blank=True,
    )
    default_reminder_days = models.PositiveIntegerField(default=3)
    default_status = models.CharField(max_length=20, choices=CalendarEvent.STATUS_CHOICES, default="draft")
    relative_start_offset_days = models.IntegerField(default=0)
    relative_end_offset_days = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_event_templates",
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="updated_event_templates",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["is_active", "created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(fields=["name"], name="templates_eventtemplate_name_unique"),
        ]

    def __str__(self) -> str:
        return self.name
