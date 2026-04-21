from django.conf import settings
from django.db import models

from apps.calendar_master.models import FinancialYear
from apps.events.models import CalendarEvent


class ApprovalRequest(models.Model):
    APPROVAL_TYPE_CHOICES = [
        ("event_update", "Event Update"),
        ("event_delete", "Event Delete"),
        ("financial_year_unlock", "Financial Year Unlock"),
        ("financial_year_unarchive", "Financial Year Unarchive"),
        ("bulk_status_override", "Bulk Status Override"),
    ]
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("approved", "Approved"),
        ("rejected", "Rejected"),
        ("cancelled", "Cancelled"),
    ]

    approval_type = models.CharField(max_length=60, choices=APPROVAL_TYPE_CHOICES)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="requested_approvals",
    )
    assigned_approver = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_approvals",
    )
    related_event = models.ForeignKey(
        CalendarEvent,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approval_requests",
    )
    related_financial_year = models.ForeignKey(
        FinancialYear,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approval_requests",
    )
    change_summary = models.TextField()
    requested_payload = models.JSONField(default=dict, blank=True)
    decision_notes = models.TextField(blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="decided_approvals",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"]),
            models.Index(fields=["approval_type", "created_at"]),
            models.Index(fields=["requested_by", "created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.approval_type} ({self.status}) #{self.id}"
