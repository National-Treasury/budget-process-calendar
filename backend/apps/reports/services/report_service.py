from __future__ import annotations

from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone

from apps.events.models import CalendarEvent
from apps.events.services.search_service import EventSearchServiceInstance


class ReportService:
    ACTIVE_STATUSES = {"draft", "active"}
    EXPORT_HEADERS = [
        "event id",
        "title",
        "description",
        "start date",
        "end date",
        "status",
        "financial year",
        "process type",
        "process owner",
        "reminder days",
        "all day",
        "summary item",
    ]
    PDF_EXPORT_HEADERS = [
        "Process",
        "Date",
        "Financial Year",
        "Type",
        "Owner",
    ]

    @staticmethod
    def _normalized_filters(filters: dict | None) -> dict:
        normalized = dict(filters or {})
        normalized.setdefault("ordering", "start_date")
        return normalized

    @classmethod
    def filtered_events(cls, filters: dict | None = None):
        queryset = EventSearchServiceInstance.search_events(cls._normalized_filters(filters))
        return queryset.select_related("financial_year", "process_type", "process_owner")

    @classmethod
    def upcoming_events(cls, *, filters: dict | None = None, days_ahead: int = 30):
        today = timezone.localdate()
        return cls.filtered_events(filters).filter(
            status__in=cls.ACTIVE_STATUSES,
            start_date__gte=today,
            start_date__lte=today + timedelta(days=days_ahead),
        )

    @classmethod
    def overdue_events(cls, *, filters: dict | None = None):
        today = timezone.localdate()
        return cls.filtered_events(filters).filter(
            status__in=cls.ACTIVE_STATUSES,
        ).filter(
            Q(end_date__lt=today) | (Q(end_date__isnull=True) & Q(start_date__lt=today))
        )

    @classmethod
    def event_rows(cls, queryset) -> list[list[str]]:
        rows: list[list[str]] = []
        for event in queryset:
            rows.append(
                [
                    str(event.id),
                    event.title,
                    event.description or "",
                    event.start_date.isoformat() if event.start_date else "",
                    event.end_date.isoformat() if event.end_date else "",
                    event.status,
                    event.financial_year.name if event.financial_year else "",
                    event.process_type.name if event.process_type else "",
                    event.process_owner.name if event.process_owner else "",
                    str(event.reminder_days),
                    "Yes" if event.all_day else "No",
                    "Yes" if event.summary_item else "No",
                ]
            )
        return rows

    @classmethod
    def event_report_rows(cls, queryset) -> list[list[str]]:
        rows: list[list[str]] = []
        for event in queryset:
            if event.is_unallocated:
                date_label = event.unallocated_window or "Unknown date"
            elif event.end_date and event.end_date != event.start_date:
                date_label = f"{event.start_date.isoformat()} to {event.end_date.isoformat()}"
            else:
                date_label = event.start_date.isoformat() if event.start_date else "Unknown date"

            rows.append(
                [
                    event.title,
                    date_label,
                    event.financial_year.name if event.financial_year else "",
                    event.process_type.name if event.process_type else "",
                    event.process_owner.name if event.process_owner else "",
                ]
            )
        return rows

    @classmethod
    def summary(cls, filters: dict | None = None) -> dict:
        queryset = cls.filtered_events(filters)
        today = timezone.localdate()

        by_status_rows = queryset.values("status").annotate(count=Count("id"))
        by_status = {row["status"]: row["count"] for row in by_status_rows}

        overdue_count = queryset.filter(
            status__in=cls.ACTIVE_STATUSES,
        ).filter(
            Q(end_date__lt=today) | (Q(end_date__isnull=True) & Q(start_date__lt=today))
        ).count()
        upcoming_count = queryset.filter(
            status__in=cls.ACTIVE_STATUSES,
            start_date__gte=today,
            start_date__lte=today + timedelta(days=30),
        ).count()

        by_process_type = [
            {
                "process_type_id": row["process_type"],
                "name": row["process_type__name"] or "Unassigned",
                "count": row["count"],
            }
            for row in queryset.values("process_type", "process_type__name").annotate(count=Count("id")).order_by("process_type__name")
        ]
        by_process_owner = [
            {
                "process_owner_id": row["process_owner"],
                "name": row["process_owner__name"] or "Unassigned",
                "count": row["count"],
            }
            for row in queryset.values("process_owner", "process_owner__name").annotate(count=Count("id")).order_by("process_owner__name")
        ]
        by_financial_year = [
            {
                "financial_year_id": row["financial_year"],
                "name": row["financial_year__name"] or "Unknown",
                "count": row["count"],
            }
            for row in queryset.values("financial_year", "financial_year__name").annotate(count=Count("id")).order_by("financial_year__name")
        ]

        return {
            "total_events": queryset.count(),
            "draft_count": by_status.get("draft", 0),
            "active_count": by_status.get("active", 0),
            "completed_count": by_status.get("completed", 0),
            "cancelled_count": by_status.get("cancelled", 0),
            "overdue_count": overdue_count,
            "upcoming_count": upcoming_count,
            "counts_by_process_type": by_process_type,
            "counts_by_process_owner": by_process_owner,
            "counts_by_financial_year": by_financial_year,
        }


ReportServiceInstance = ReportService()
