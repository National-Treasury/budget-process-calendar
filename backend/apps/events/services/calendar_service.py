from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta

from django.db.models import Q, QuerySet

from apps.calendar_master.models import FinancialYear
from apps.calendar_master.services.holiday_service import HolidaySummary, get_holidays_for_range
from apps.events.models import CalendarEvent


def iter_dates(start_date: date, end_date: date):
    current = start_date
    while current <= end_date:
        yield current
        current += timedelta(days=1)


def get_month_bounds(year: int, month: int) -> tuple[date, date]:
    start = date(year, month, 1)
    next_month = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
    return start, next_month - timedelta(days=1)


def get_calendar_event_queryset(
    start_date: date,
    end_date: date,
    *,
    financial_year_id: int | None = None,
    process_type_id: int | None = None,
    process_type_ids: set[int] | None = None,
    process_owner_id: int | None = None,
    process_category: str | None = None,
    summary_item: bool | None = None,
) -> QuerySet[CalendarEvent]:
    queryset = CalendarEvent.objects.select_related(
        "financial_year",
        "process_type",
        "process_owner",
        "created_by",
        "updated_by",
    ).filter(
        start_date__lte=end_date,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=start_date))

    if financial_year_id:
        queryset = queryset.filter(financial_year_id=financial_year_id)
    if process_type_id:
        queryset = queryset.filter(process_type_id=process_type_id)
    if process_type_ids is not None:
        queryset = queryset.filter(process_type_id__in=process_type_ids)
    if process_owner_id:
        queryset = queryset.filter(process_owner_id=process_owner_id)
    if process_category:
        queryset = queryset.filter(process_category=process_category)
    if summary_item is not None:
        queryset = queryset.filter(summary_item=summary_item)
    return queryset


@dataclass(frozen=True)
class DayBucket:
    date: date
    events: list[CalendarEvent]
    holidays: list[HolidaySummary]


def build_day_buckets(
    start_date: date,
    end_date: date,
    *,
    financial_year_id: int | None = None,
    process_type_id: int | None = None,
    process_type_ids: set[int] | None = None,
    process_owner_id: int | None = None,
    process_category: str | None = None,
    summary_item: bool | None = None,
) -> list[DayBucket]:
    events = get_calendar_event_queryset(
        start_date,
        end_date,
        financial_year_id=financial_year_id,
        process_type_id=process_type_id,
        process_type_ids=process_type_ids,
        process_owner_id=process_owner_id,
        process_category=process_category,
        summary_item=summary_item,
    )
    holidays = get_holidays_for_range(start_date, end_date)

    event_map: dict[date, list[CalendarEvent]] = defaultdict(list)
    for event in events:
        event_end = event.end_date or event.start_date
        for event_date in iter_dates(max(event.start_date, start_date), min(event_end, end_date)):
            event_map[event_date].append(event)

    holiday_map: dict[date, list[HolidaySummary]] = defaultdict(list)
    from dataclasses import replace

    # Pre-calculate observed dates mapping to format manual entries if they exist
    observed_dates_map = {}
    for holiday in holidays:
        if holiday.observed_date and holiday.observed_date != holiday.date:
            observed_dates_map[holiday.observed_date] = holiday

    for holiday in holidays:
        # Check if this literal holiday is actually a manually added observed holiday
        is_manual_observed = holiday.date in observed_dates_map and holiday.id != observed_dates_map[holiday.date].id
        
        name = holiday.name
        if is_manual_observed:
            original_holiday = observed_dates_map[holiday.date]
            name = f"Public holiday (due to {original_holiday.name} falling on Sunday)"

        # Always map the holiday to its literal date
        holiday_map[holiday.date].append(replace(holiday, name=name))
        
        # Determine if we should also dynamically append an observed projection
        if holiday.observed_date and holiday.observed_date != holiday.date:
            # Check if the user manually defined a holiday on this observed date already
            # to prevent showing both "X (Observed)" and "Public Holiday (Observed)"
            manual_exists = any(h.date == holiday.observed_date and h.id != holiday.id for h in holidays)
            if not manual_exists:
                holiday_map[holiday.observed_date].append(
                    replace(
                        holiday,
                        name=f"Public holiday (due to {holiday.name} falling on Sunday)",
                        date=holiday.observed_date,
                    )
                )

    buckets: list[DayBucket] = []
    for bucket_date in iter_dates(start_date, end_date):
        buckets.append(
            DayBucket(
                date=bucket_date,
                events=event_map.get(bucket_date, []),
                holidays=holiday_map.get(bucket_date, []),
            )
        )
    return buckets


def get_monthly_calendar(
    *,
    year: int,
    month: int,
    financial_year_id: int | None = None,
    process_type_id: int | None = None,
    process_type_ids: set[int] | None = None,
    process_owner_id: int | None = None,
    process_category: str | None = None,
    summary_item: bool | None = None,
) -> dict:
    start_date, end_date = get_month_bounds(year, month)
    days = build_day_buckets(
        start_date,
        end_date,
        financial_year_id=financial_year_id,
        process_type_id=process_type_id,
        process_type_ids=process_type_ids,
        process_owner_id=process_owner_id,
        process_category=process_category,
        summary_item=summary_item,
    )
    return {"year": year, "month": month, "days": days}


def get_annual_calendar(
    *,
    financial_year_id: int,
    process_type_id: int | None = None,
    process_type_ids: set[int] | None = None,
    process_owner_id: int | None = None,
    process_category: str | None = None,
    summary_item: bool | None = None,
) -> dict:
    financial_year = FinancialYear.objects.get(pk=financial_year_id)
    months = []
    current = financial_year.start_date.replace(day=1)
    while current <= financial_year.end_date:
        month_start, month_end = get_month_bounds(current.year, current.month)
        bounded_end = min(month_end, financial_year.end_date)
        bounded_start = max(month_start, financial_year.start_date)
        months.append(
            {
                "month": current.month,
                "year": current.year,
                "days": build_day_buckets(
                    bounded_start,
                    bounded_end,
                    financial_year_id=financial_year_id,
                    process_type_id=process_type_id,
                    process_type_ids=process_type_ids,
                    process_owner_id=process_owner_id,
                    process_category=process_category,
                    summary_item=summary_item,
                ),
            }
        )
        current = date(current.year + 1, 1, 1) if current.month == 12 else date(current.year, current.month + 1, 1)

    return {"year": financial_year.name, "months": months}
