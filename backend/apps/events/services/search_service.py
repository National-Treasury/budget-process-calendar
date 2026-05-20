from __future__ import annotations

from django.db.models import Q, QuerySet

from apps.events.models import CalendarEvent


class SearchValidationError(ValueError):
    pass


class EventSearchService:
    MONTH_NAMES = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ]
    ORDERING_FIELDS = {
        "start_date",
        "-start_date",
        "end_date",
        "-end_date",
        "title",
        "-title",
        "summary_item",
        "-summary_item",
        "process_type__name",
        "-process_type__name",
        "process_owner__name",
        "-process_owner__name",
        "reminder_days",
        "-reminder_days",
        "status",
        "-status",
        "created_at",
        "-created_at",
    }
    VALID_STATUSES = {choice[0] for choice in CalendarEvent.STATUS_CHOICES}

    @classmethod
    def _base_queryset(cls) -> QuerySet[CalendarEvent]:
        return CalendarEvent.objects.select_related(
            "financial_year",
            "process_type",
            "process_owner",
            "recurring_event",
            "source_event",
            "duplicated_from_financial_year",
            "status_changed_by",
            "created_by",
            "updated_by",
        )

    @classmethod
    def _parse_statuses(cls, *, status: str | None, statuses: str | None) -> list[str]:
        values: list[str] = []
        if statuses:
            values.extend([part.strip() for part in statuses.split(",") if part.strip()])
        if status:
            values.append(status)

        if not values:
            return []

        unknown = [value for value in values if value not in cls.VALID_STATUSES]
        if unknown:
            raise SearchValidationError(f"Unknown status value(s): {', '.join(sorted(set(unknown)))}")
        return sorted(set(values))

    @classmethod
    def search_events(cls, filters: dict) -> QuerySet[CalendarEvent]:
        queryset = cls._base_queryset()

        q = (filters.get("q") or "").strip()
        if q:
            queryset = queryset.filter(
                Q(title__icontains=q)
                | Q(description__icontains=q)
                | Q(process_type__name__icontains=q)
                | Q(process_owner__name__icontains=q)
            )

        if filters.get("financial_year"):
            queryset = queryset.filter(financial_year_id=filters["financial_year"])
        if filters.get("process_type"):
            queryset = queryset.filter(process_type_id=filters["process_type"])
        if filters.get("process_owner"):
            queryset = queryset.filter(process_owner_id=filters["process_owner"])
        if filters.get("process_category"):
            queryset = queryset.filter(process_category=filters["process_category"])
        if filters.get("all_day") is not None:
            queryset = queryset.filter(all_day=filters["all_day"])
        if filters.get("is_unallocated") is not None:
            queryset = queryset.filter(is_unallocated=filters["is_unallocated"])
        if filters.get("unallocated_month"):
            month_name = cls.MONTH_NAMES[int(filters["unallocated_month"]) - 1]
            queryset = queryset.filter(unallocated_window__icontains=month_name)
        if filters.get("summary_item") is not None:
            queryset = queryset.filter(summary_item=filters["summary_item"])

        statuses = cls._parse_statuses(status=filters.get("status"), statuses=filters.get("statuses"))
        if statuses:
            queryset = queryset.filter(status__in=statuses)

        if filters.get("start_date_after"):
            queryset = queryset.filter(start_date__gte=filters["start_date_after"])
        if filters.get("start_date_before"):
            queryset = queryset.filter(start_date__lte=filters["start_date_before"])
        if filters.get("end_date_after"):
            queryset = queryset.filter(end_date__gte=filters["end_date_after"])
        if filters.get("end_date_before"):
            queryset = queryset.filter(end_date__lte=filters["end_date_before"])

        ordering = filters.get("ordering") or "start_date"
        if ordering not in cls.ORDERING_FIELDS:
            raise SearchValidationError("Unsupported ordering value.")

        return queryset.order_by(ordering, "title")


EventSearchServiceInstance = EventSearchService()
