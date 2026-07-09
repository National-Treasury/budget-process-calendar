from __future__ import annotations

from datetime import timedelta
import re

from django.db.models import Count, Q
from django.utils import timezone

from apps.events.models import CalendarEvent
from apps.events.services.search_service import EventSearchService, EventSearchServiceInstance


class ReportService:
    ACTIVE_STATUSES = {"draft", "active"}
    EXPORT_HEADERS = [
        "title",
        "description",
        "start date",
        "end date",
        "unallocated date",
        "financial year",
        "process type",
        "process owner",
        "summary item",
    ]
    EXPORT_HEADERS_WITH_UNKNOWN_MONTH = [
        "title",
        "description",
        "start date",
        "end date",
        "unallocated date",
        "unallocated month",
        "financial year",
        "process type",
        "process owner",
        "summary item",
    ]
    PDF_EXPORT_HEADERS = [
        "Process",
        "Date",
        "Financial Year",
        "Type",
        "Owner",
        "Proccess Without Date",
    ]
    UNKNOWN_MONTH_PATTERNS = [
        (index + 1, re.compile(rf"\b{month}\b", re.IGNORECASE))
        for index, month in enumerate([*EventSearchService.MONTH_NAMES, *EventSearchService.MONTH_ABBREVIATIONS])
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
    def export_headers(cls, *, include_unknown_dates: bool = False) -> list[str]:
        return cls.EXPORT_HEADERS_WITH_UNKNOWN_MONTH if include_unknown_dates else cls.EXPORT_HEADERS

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
    def event_rows(cls, queryset, *, include_unknown_dates: bool = False) -> list[list[str]]:
        rows: list[list[str]] = []
        for event in queryset:
            row = [
                event.title,
                event.description or "",
                event.start_date.isoformat() if event.start_date else "",
                event.end_date.isoformat() if event.end_date else "",
                "true" if event.is_unallocated else "false",
            ]
            if include_unknown_dates:
                row.append(cls._unallocated_month_value(event))
            row.extend(
                [
                    event.financial_year.name if event.financial_year else "",
                    event.process_type.name if event.process_type else "",
                    event.process_owner.name if event.process_owner else "",
                    "Yes" if event.summary_item else "No",
                ]
            )
            rows.append(row)
        return rows

    @classmethod
    def _unallocated_month_value(cls, event) -> str:
        if not (event.is_unallocated or not event.start_date):
            return ""
        return cls._extract_unallocated_month(event.unallocated_window)

    @classmethod
    def _extract_unallocated_month(cls, value: str | None) -> str:
        text = (value or "").strip()
        if not text:
            return ""

        month_field_match = re.search(r"month\s*[:=]\s*([^;,\n]+)", text, re.IGNORECASE)
        if month_field_match:
            extracted = cls._normalize_month_value(month_field_match.group(1))
            if extracted:
                return extracted

        return cls._normalize_month_value(text)

    @classmethod
    def _normalize_month_value(cls, value: str | None) -> str:
        text = (value or "").strip()
        if not text:
            return ""

        lowered = text.lower()
        for month_name, month_abbreviation in zip(EventSearchService.MONTH_NAMES, EventSearchService.MONTH_ABBREVIATIONS):
            if re.search(rf"\b{re.escape(month_name.lower())}\b", lowered) or re.search(
                rf"\b{re.escape(month_abbreviation.lower())}\b",
                lowered,
            ):
                return month_name

        if re.fullmatch(r"0?[1-9]|1[0-2]", text):
            return EventSearchService.MONTH_NAMES[int(text) - 1]

        return ""

    @classmethod
    def event_report_rows(cls, queryset) -> list[list[str]]:
        rows: list[list[str]] = []
        for event in queryset:
            rows.append(cls._event_report_row(event))
        return rows

    @staticmethod
    def _event_report_row(event) -> list[str]:
        if event.is_unallocated:
            date_label = event.unallocated_window or "Unknown date"
        elif event.end_date and event.end_date != event.start_date:
            date_label = f"{event.start_date.isoformat()} to {event.end_date.isoformat()}"
        else:
            date_label = event.start_date.isoformat() if event.start_date else "Unknown date"

        return [
            event.title,
            date_label,
            event.financial_year.name if event.financial_year else "",
            event.process_type.name if event.process_type else "",
            event.process_owner.name if event.process_owner else "",
            "Yes" if event.is_unallocated or not event.start_date else "No",
        ]

    @classmethod
    def _unknown_month_index(cls, value: str | None) -> int:
        text = (value or "").strip()
        if not text:
            return 13

        for month_index, pattern in cls.UNKNOWN_MONTH_PATTERNS:
            if pattern.search(text):
                return month_index if month_index <= 12 else month_index - 12

        return 13

    @classmethod
    def event_report_sections(cls, queryset) -> list[dict[str, list[list[str]] | str]]:
        dated_events = []
        unknown_events = []

        for event in queryset:
            if event.is_unallocated or not event.start_date:
                unknown_events.append(event)
            else:
                dated_events.append(event)

        dated_events.sort(key=lambda event: (event.start_date, event.end_date or event.start_date, event.title.lower()))
        unknown_events.sort(
            key=lambda event: (
                cls._unknown_month_index(event.unallocated_window),
                (event.unallocated_window or "").lower(),
                event.title.lower(),
            )
        )

        sections: list[dict[str, list[list[str]] | str]] = []
        if dated_events:
            sections.append(
                {
                    "title": "",
                    "rows": [cls._event_report_row(event) for event in dated_events],
                }
            )
        if unknown_events:
            sections.append(
                {
                    "title": "",
                    "rows": [cls._event_report_row(event) for event in unknown_events],
                }
            )
        return sections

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
