from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

from apps.calendar_master.models import Holiday


def calculate_observed_date(holiday_date: date, is_public_holiday: bool, explicit_observed_date: date | None = None) -> date | None:
    if explicit_observed_date:
        return explicit_observed_date
    if not is_public_holiday:
        return None
    if holiday_date.weekday() == 6:
        return holiday_date + timedelta(days=1)
    return None


@dataclass(frozen=True)
class HolidaySummary:
    id: int
    name: str
    date: date
    observed_date: date | None
    is_public_holiday: bool


def get_holidays_for_range(start_date: date, end_date: date, financial_year_id: int | None = None) -> list[HolidaySummary]:
    queryset = Holiday.objects.all()
    if financial_year_id:
        queryset = queryset.filter(financial_year_id=financial_year_id)

    summaries: list[HolidaySummary] = []
    for holiday in queryset:
        observed_date = calculate_observed_date(holiday.date, holiday.is_public_holiday, holiday.observed_date)
        effective_date = observed_date or holiday.date
        if start_date <= effective_date <= end_date:
            summaries.append(
                HolidaySummary(
                    id=holiday.id,
                    name=holiday.name,
                    date=holiday.date,
                    observed_date=observed_date,
                    is_public_holiday=holiday.is_public_holiday,
                )
            )
    return summaries
