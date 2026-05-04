from django.conf import settings
from django.db import models

from apps.calendar_master.models import FinancialYear, ProcessOwner, ProcessType


class CalendarEvent(models.Model):
    STATUS_CHOICES = [
        ("draft", "Draft"),
        ("active", "Active"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
    ]
    REMINDER_PRIORITY_CHOICES = [
        ("standard", "Standard"),
        ("critical", "Critical"),
    ]

    PROCESS_CATEGORY_CHOICES = [
        ("internal", "Internal"),
        ("external", "External"),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    process_category = models.CharField(
        max_length=20,
        choices=PROCESS_CATEGORY_CHOICES,
        default="internal",
    )
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    is_unallocated = models.BooleanField(default=False)
    unallocated_window = models.CharField(max_length=255, blank=True)
    summary_item = models.BooleanField(default=False)
    all_day = models.BooleanField(default=True)
    financial_year = models.ForeignKey(FinancialYear, on_delete=models.CASCADE, related_name="events")
    process_type = models.ForeignKey(ProcessType, on_delete=models.PROTECT, related_name="events")
    process_owner = models.ForeignKey(ProcessOwner, on_delete=models.PROTECT, related_name="events")
    reminder_days = models.PositiveIntegerField(default=0)
    reminder_priority = models.CharField(max_length=20, choices=REMINDER_PRIORITY_CHOICES, default="standard")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    recurring_event = models.ForeignKey(
        "RecurringEvent",
        on_delete=models.CASCADE,
        related_name="generated_events",
        null=True,
        blank=True,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_events",
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="updated_events",
    )
    source_event = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="duplicated_events",
    )
    duplicated_from_financial_year = models.ForeignKey(
        FinancialYear,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="source_events",
    )
    status_changed_at = models.DateTimeField(null=True, blank=True)
    status_changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="event_status_changes",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["start_date", "title"]
        indexes = [
            models.Index(fields=["start_date"]),
            models.Index(fields=["is_unallocated"]),
            models.Index(fields=["summary_item"], name="events_cale_summary_f8f24b_idx"),
            models.Index(fields=["financial_year"]),
            models.Index(fields=["process_type"]),
            models.Index(fields=["process_owner"]),
            models.Index(fields=["status"]),
            models.Index(fields=["reminder_priority"], name="events_cale_reminde_43f9f6_idx"),
            models.Index(fields=["financial_year", "title", "start_date", "process_type", "process_owner"]),
        ]

    def __str__(self) -> str:
        return self.title


class RecurringEvent(models.Model):
    RECURRENCE_TYPE_CHOICES = [
        ("daily", "Daily"),
        ("weekly", "Weekly"),
        ("monthly", "Monthly"),
    ]

    base_event = models.OneToOneField(CalendarEvent, on_delete=models.CASCADE, related_name="recurrence_config")
    recurrence_type = models.CharField(max_length=20, choices=RECURRENCE_TYPE_CHOICES)
    interval = models.PositiveIntegerField(default=1)
    end_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.base_event.title} ({self.recurrence_type})"


class DuplicationJob(models.Model):
    STATUS_CHOICES = [
        ("previewed", "Previewed"),
        ("running", "Running"),
        ("completed", "Completed"),
        ("failed", "Failed"),
    ]

    source_financial_year = models.ForeignKey(
        FinancialYear, on_delete=models.CASCADE, related_name="duplication_sources"
    )
    target_financial_year = models.ForeignKey(
        FinancialYear, on_delete=models.CASCADE, related_name="duplication_targets"
    )
    initiated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="duplication_jobs",
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="previewed")
    total_source_events = models.PositiveIntegerField(default=0)
    total_created_events = models.PositiveIntegerField(default=0)
    total_skipped_events = models.PositiveIntegerField(default=0)
    total_conflicts = models.PositiveIntegerField(default=0)
    preview_payload = models.JSONField(default=dict, blank=True)
    result_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Job {self.id}: {self.source_financial_year} -> {self.target_financial_year} ({self.status})"


class SavedView(models.Model):
    name = models.CharField(max_length=120)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_views",
    )
    filters = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "name"], name="events_saved_view_user_name_unique"),
        ]
        indexes = [
            models.Index(fields=["user", "created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.user_id}:{self.name}"


class EventHistory(models.Model):
    ACTION_CHOICES = [
        ("create", "Create"),
        ("update", "Update"),
        ("delete", "Delete"),
    ]

    event = models.ForeignKey(
        CalendarEvent,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="history_entries",
    )
    event_id_snapshot = models.PositiveBigIntegerField()
    field_name = models.CharField(max_length=100)
    old_value = models.TextField(blank=True, default="")
    new_value = models.TextField(blank=True, default="")
    action = models.CharField(max_length=20, choices=ACTION_CHOICES)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="event_history_changes",
    )
    change_reason = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["event_id_snapshot", "created_at"]),
            models.Index(fields=["action", "field_name"]),
        ]

    def __str__(self) -> str:
        return f"Event {self.event_id_snapshot} {self.action} {self.field_name}"
