from dataclasses import dataclass
from datetime import date, datetime
from typing import Iterable

from django.db import transaction
from openpyxl import load_workbook

from apps.accounts.models import User
from apps.calendar_master.models import FinancialYear, ProcessOwner, ProcessType
from apps.events.models import CalendarEvent


def _normalize_spaces(value: str) -> str:
    return " ".join(value.split())


def _text(value: object) -> str:
    if value is None:
        return ""
    return _normalize_spaces(str(value).strip())


def _to_date(value: object) -> date | None:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return None


def _parse_reminder_days(value: object) -> int:
    text_value = _text(value).lower()
    if not text_value or text_value == "no reminder":
        return 0
    digits = "".join(ch for ch in text_value if ch.isdigit())
    return int(digits) if digits else 0


def _fy_name_for_date(start: date) -> str:
    if start.month >= 4:
        return f"{start.year}/{str(start.year + 1)[2:]}"
    return f"{start.year - 1}/{str(start.year)[2:]}"


@dataclass
class UploadRow:
    title: str
    process_type: str
    process_owner: str
    description: str
    reminder_days: int
    start_date: date | None
    is_unallocated: bool


def _read_allocated_rows(workbook) -> list[UploadRow]:
    try:
        sheet = workbook["Allocated Dates"]
    except KeyError as error:
        raise ValueError("Workbook must contain a sheet named 'Allocated Dates'.") from error

    rows: list[UploadRow] = []
    for row in sheet.iter_rows(min_row=2, values_only=True):
        start_date = _to_date(row[0])
        title = _text(row[1])
        process_type = _text(row[2])
        description = _text(row[3])
        process_owner = _text(row[4])
        reminder_days = _parse_reminder_days(row[5] if len(row) > 5 else None)
        if not (start_date and title and process_type and process_owner):
            continue
        rows.append(
            UploadRow(
                title=title,
                process_type=process_type,
                process_owner=process_owner,
                description=description,
                reminder_days=reminder_days,
                start_date=start_date,
                is_unallocated=False,
            )
        )
    return rows


def _read_unallocated_rows(workbook) -> list[UploadRow]:
    try:
        sheet = workbook["Unallocated Dates"]
    except KeyError as error:
        raise ValueError("Workbook must contain a sheet named 'Unallocated Dates'.") from error

    rows: list[UploadRow] = []
    for row in sheet.iter_rows(min_row=2, values_only=True):
        month = _text(row[0])
        set_date = _text(row[1])
        title = _text(row[2])
        process_type = _text(row[3])
        description = _text(row[4])
        process_owner = _text(row[5])
        reminder_days = _parse_reminder_days(row[6] if len(row) > 6 else None)
        if not (title and process_type and process_owner):
            continue
        if month or set_date:
            window_prefix = f"[Unallocated Window: Month={month or 'N/A'}; SetDate={set_date or 'N/A'}]"
            description = f"{window_prefix} {description}".strip()
        rows.append(
            UploadRow(
                title=title,
                process_type=process_type,
                process_owner=process_owner,
                description=description,
                reminder_days=reminder_days,
                start_date=None,
                is_unallocated=True,
            )
        )
    return rows


def _ensure_financial_year(name: str) -> FinancialYear:
    start_year = int(name.split("/")[0])
    financial_year, _ = FinancialYear.objects.get_or_create(
        name=name,
        defaults={
            "start_date": date(start_year, 4, 1),
            "end_date": date(start_year + 1, 3, 31),
            "is_active": False,
            "is_locked": False,
            "is_archived": False,
        },
    )
    return financial_year


def _iter_financial_year_names(allocated_rows: Iterable[UploadRow], unallocated_financial_year: str) -> set[str]:
    names = {_fy_name_for_date(row.start_date) for row in allocated_rows if row.start_date}
    names.add(unallocated_financial_year)
    return names


@transaction.atomic
def import_budget_workbook(*, file_obj, actor: User, unallocated_financial_year: str) -> dict:
    workbook = load_workbook(file_obj, data_only=True)
    allocated_rows = _read_allocated_rows(workbook)
    unallocated_rows = _read_unallocated_rows(workbook)

    for fy_name in sorted(_iter_financial_year_names(allocated_rows, unallocated_financial_year)):
        _ensure_financial_year(fy_name)

    created_events = 0
    updated_events = 0

    def upsert_event(row: UploadRow, fy_name: str) -> None:
        nonlocal created_events, updated_events
        process_type, _ = ProcessType.objects.get_or_create(name=row.process_type)
        process_owner, _ = ProcessOwner.objects.get_or_create(name=row.process_owner)
        financial_year = FinancialYear.objects.get(name=fy_name)
        existing_queryset = CalendarEvent.objects.filter(
            title=row.title,
            start_date=row.start_date,
            is_unallocated=row.is_unallocated,
            process_owner=process_owner,
            financial_year=financial_year,
        )
        existing_count = existing_queryset.count()
        if existing_count == 0:
            CalendarEvent.objects.create(
                title=row.title,
                start_date=row.start_date,
                is_unallocated=row.is_unallocated,
                process_owner=process_owner,
                financial_year=financial_year,
                description=row.description,
                process_type=process_type,
                end_date=None,
                summary_item=False,
                all_day=True,
                process_category="internal",
                reminder_days=row.reminder_days,
                reminder_priority="standard",
                status="active",
                created_by=actor,
                updated_by=actor,
            )
            created_events += 1
            return

        existing_queryset.update(
            description=row.description,
            process_type=process_type,
            end_date=None,
            all_day=True,
            process_category="internal",
            reminder_days=row.reminder_days,
            reminder_priority="standard",
            status="active",
            updated_by=actor,
        )
        updated_events += existing_count

    for row in allocated_rows:
        upsert_event(row, _fy_name_for_date(row.start_date))
    for row in unallocated_rows:
        upsert_event(row, unallocated_financial_year)

    return {
        "allocated_rows_processed": len(allocated_rows),
        "unallocated_rows_processed": len(unallocated_rows),
        "events_created": created_events,
        "events_updated": updated_events,
    }
