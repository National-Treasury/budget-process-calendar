from __future__ import annotations

from datetime import date

from django.db.models import Case, IntegerField, Q, QuerySet, Value, When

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
    MONTH_ABBREVIATIONS = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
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
    UNKNOWN_DATE_QUERY = Q(is_unallocated=True) | Q(start_date__isnull=True)
    UNKNOWN_MONTH_ORDER = [
        ("january", 1),
        ("jan", 1),
        ("february", 2),
        ("feb", 2),
        ("march", 3),
        ("mar", 3),
        ("april", 4),
        ("apr", 4),
        ("may", 5),
        ("june", 6),
        ("jun", 6),
        ("july", 7),
        ("jul", 7),
        ("august", 8),
        ("aug", 8),
        ("september", 9),
        ("sep", 9),
        ("october", 10),
        ("oct", 10),
        ("november", 11),
        ("nov", 11),
        ("december", 12),
        ("dec", 12),
    ]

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
    def _iter_month_starts(cls, *, start_date: date, end_date: date) -> list[tuple[int, int]]:
        current_year = start_date.year
        current_month = start_date.month
        months: list[tuple[int, int]] = []

        while (current_year, current_month) <= (end_date.year, end_date.month):
            months.append((current_year, current_month))
            if current_month == 12:
                current_year += 1
                current_month = 1
            else:
                current_month += 1

        return months

    @classmethod
    def _unknown_date_month_range_query(cls, *, start_date: date, end_date: date) -> Q:
        query = Q()
        for year, month in cls._iter_month_starts(start_date=start_date, end_date=end_date):
            month_name = cls.MONTH_NAMES[month - 1]
            month_abbreviation = cls.MONTH_ABBREVIATIONS[month - 1]
            month_number = str(month)
            month_number_padded = f"{month:02d}"
            query |= (
                Q(unallocated_window__iexact=month_name)
                | Q(unallocated_window__iexact=month_abbreviation)
                | Q(unallocated_window__icontains=month_name)
                | Q(unallocated_window__icontains=month_abbreviation)
                | Q(unallocated_window__icontains=f"{month_name},")
                | Q(unallocated_window__icontains=f"{month_abbreviation},")
                | Q(unallocated_window__icontains=f"{month_name} {year}")
                | Q(unallocated_window__icontains=f"{month_abbreviation} {year}")
                | Q(unallocated_window__icontains=f"Month={month_name}")
                | Q(unallocated_window__icontains=f"Month={month_abbreviation}")
                | Q(unallocated_window__icontains=f"Month={month_number}")
                | Q(unallocated_window__icontains=f"Month={month_number_padded}")
                | Q(unallocated_window__icontains=f"Month: {month_name}")
                | Q(unallocated_window__icontains=f"Month: {month_abbreviation}")
                | Q(unallocated_window__icontains=f"Month: {month_number}")
                | Q(unallocated_window__icontains=f"Month: {month_number_padded}")
                | Q(unallocated_window__icontains=f"month={month_name.lower()}")
                | Q(unallocated_window__icontains=f"month={month_abbreviation.lower()}")
                | Q(unallocated_window__icontains=f"month={month_number}")
                | Q(unallocated_window__icontains=f"month={month_number_padded}")
            )
        return query

    @classmethod
    def _apply_date_filters(cls, queryset: QuerySet[CalendarEvent], filters: dict) -> QuerySet[CalendarEvent]:
        if filters.get("start_date_after"):
            queryset = queryset.filter(start_date__gte=filters["start_date_after"])
        if filters.get("start_date_before"):
            queryset = queryset.filter(start_date__lte=filters["start_date_before"])
        if filters.get("end_date_after"):
            queryset = queryset.filter(end_date__gte=filters["end_date_after"])
        if filters.get("end_date_before"):
            queryset = queryset.filter(end_date__lte=filters["end_date_before"])
        return queryset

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

        include_unknown_dates = filters.get("include_unknown_dates")
        if include_unknown_dates is None:
            queryset = cls._apply_date_filters(queryset, filters)
        elif include_unknown_dates:
            dated_queryset = cls._apply_date_filters(queryset.exclude(cls.UNKNOWN_DATE_QUERY), filters)
            unknown_queryset = queryset.filter(cls.UNKNOWN_DATE_QUERY)
            if filters.get("start_date_after") and filters.get("start_date_before"):
                unknown_queryset = unknown_queryset.filter(
                    cls._unknown_date_month_range_query(
                        start_date=filters["start_date_after"],
                        end_date=filters["start_date_before"],
                    )
                )
            queryset = dated_queryset | unknown_queryset
        else:
            queryset = cls._apply_date_filters(queryset.exclude(cls.UNKNOWN_DATE_QUERY), filters)

        ordering = filters.get("ordering") or "start_date"
        if ordering not in cls.ORDERING_FIELDS:
            raise SearchValidationError("Unsupported ordering value.")

        if include_unknown_dates:
            queryset = queryset.annotate(
                unknown_date_sort=Case(
                    When(cls.UNKNOWN_DATE_QUERY, then=Value(1)),
                    default=Value(0),
                    output_field=IntegerField(),
                ),
                unknown_month_sort=Case(
                    *[
                        When(unallocated_window__icontains=month_value, then=Value(month_index))
                        for month_value, month_index in cls.UNKNOWN_MONTH_ORDER
                    ],
                    default=Value(13),
                    output_field=IntegerField(),
                )
            ).order_by("unknown_date_sort", "unknown_month_sort", ordering, "title")

            return queryset

        return queryset.order_by(ordering, "title")


EventSearchServiceInstance = EventSearchService()
