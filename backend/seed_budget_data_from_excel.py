import argparse
import os
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
from typing import Iterable

import django
from openpyxl import load_workbook


def _normalize_spaces(value: str) -> str:
    return " ".join(value.split())


def _text(value: object) -> str:
    if value is None:
        return ""
    return _normalize_spaces(str(value).strip())


def _parse_reminder(value: object) -> int:
    reminder_text = _text(value).lower()
    if not reminder_text or reminder_text == "no reminder":
        return 0
    digits = "".join(ch for ch in reminder_text if ch.isdigit())
    return int(digits) if digits else 0


def _to_date(value: object) -> date | None:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return None


@dataclass
class EventSeedRow:
    title: str
    process_type: str
    description: str
    process_owner: str
    reminder_days: int
    start_date: date | None
    is_unallocated: bool


def _iter_allocated_rows(workbook_path: Path) -> Iterable[EventSeedRow]:
    workbook = load_workbook(workbook_path, data_only=True)
    sheet = workbook["Allocated Dates"]
    for row in sheet.iter_rows(min_row=2, values_only=True):
        start = _to_date(row[0])
        title = _text(row[1])
        process_type = _text(row[2])
        description = _text(row[3])
        process_owner = _text(row[4])
        reminder_days = _parse_reminder(row[5] if len(row) > 5 else None)
        if not (start and title and process_type and process_owner):
            continue
        yield EventSeedRow(
            title=title,
            process_type=process_type,
            description=description,
            process_owner=process_owner,
            reminder_days=reminder_days,
            start_date=start,
            is_unallocated=False,
        )


def _iter_unallocated_rows(workbook_path: Path) -> Iterable[EventSeedRow]:
    workbook = load_workbook(workbook_path, data_only=True)
    sheet = workbook["Unallocated Dates"]
    for row in sheet.iter_rows(min_row=2, values_only=True):
        month = _text(row[0])
        set_date = _text(row[1])
        title = _text(row[2])
        process_type = _text(row[3])
        description = _text(row[4])
        process_owner = _text(row[5])
        reminder_days = _parse_reminder(row[6] if len(row) > 6 else None)
        if not (title and process_type and process_owner):
            continue
        if month or set_date:
            window = f"[Unallocated Window: Month={month or 'N/A'}; SetDate={set_date or 'N/A'}]"
            description = f"{window} {description}".strip()
        yield EventSeedRow(
            title=title,
            process_type=process_type,
            description=description,
            process_owner=process_owner,
            reminder_days=reminder_days,
            start_date=None,
            is_unallocated=True,
        )


def _fy_name_for_date(start: date) -> str:
    return f"{start.year}/{str(start.year + 1)[2:]}" if start.month >= 4 else f"{start.year - 1}/{str(start.year)[2:]}"


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Seed budget process events from Excel workbook.")
    parser.add_argument(
        "--excel",
        required=True,
        help="Absolute or relative path to Excel workbook with Allocated Dates and Unallocated Dates sheets.",
    )
    parser.add_argument(
        "--unallocated-financial-year",
        default="2025/26",
        help="Financial year name to assign to unallocated rows (default: 2025/26).",
    )
    parser.add_argument(
        "--settings",
        default=os.getenv("DJANGO_SETTINGS_MODULE", "config.settings.dev"),
        help="Django settings module to use (default: config.settings.dev unless DJANGO_SETTINGS_MODULE is set).",
    )
    return parser.parse_args()


def run() -> None:
    args = _parse_args()
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", args.settings)
    django.setup()

    from apps.accounts.models import User
    from apps.calendar_master.models import FinancialYear, ProcessOwner, ProcessType
    from apps.events.models import CalendarEvent

    workbook_path = Path(args.excel).resolve()
    if not workbook_path.exists():
        raise FileNotFoundError(f"Workbook not found: {workbook_path}")

    admin = User.objects.filter(is_superuser=True).first()
    if admin is None:
        admin = User.objects.create_superuser(
            email="seed_admin@local.test",
            password="TempSeedPassword!123",
            first_name="Seed",
            last_name="Admin",
        )

    allocated_rows = list(_iter_allocated_rows(workbook_path))
    unallocated_rows = list(_iter_unallocated_rows(workbook_path))

    all_fy_names = {_fy_name_for_date(row.start_date) for row in allocated_rows if row.start_date}
    all_fy_names.add(args.unallocated_financial_year)

    for fy_name in sorted(all_fy_names):
        start_year = int(fy_name.split("/")[0])
        FinancialYear.objects.get_or_create(
            name=fy_name,
            defaults={
                "start_date": date(start_year, 4, 1),
                "end_date": date(start_year + 1, 3, 31),
                "is_active": False,
                "is_locked": False,
                "is_archived": False,
            },
        )

    created_events = 0
    existing_events = 0

    def upsert_event(row: EventSeedRow, fy_name: str) -> None:
        nonlocal created_events, existing_events
        process_type, _ = ProcessType.objects.get_or_create(name=row.process_type)
        process_owner, _ = ProcessOwner.objects.get_or_create(name=row.process_owner)
        financial_year = FinancialYear.objects.get(name=fy_name)

        lookup = {
            "title": row.title,
            "start_date": row.start_date,
            "is_unallocated": row.is_unallocated,
            "process_owner": process_owner,
            "financial_year": financial_year,
        }
        defaults = {
            "description": row.description,
            "process_type": process_type,
            "end_date": row.start_date,
            "summary_item": False,
            "all_day": True,
            "process_category": "internal",
            "reminder_days": row.reminder_days,
            "reminder_priority": "standard",
            "status": "active",
            "created_by": admin,
            "updated_by": admin,
        }
        event, created = CalendarEvent.objects.get_or_create(**lookup, defaults=defaults)
        if created:
            created_events += 1
        else:
            CalendarEvent.objects.filter(id=event.id).update(
                description=row.description,
                process_type=process_type,
                end_date=row.start_date,
                all_day=True,
                process_category="internal",
                reminder_days=row.reminder_days,
                reminder_priority="standard",
                status="active",
                updated_by=admin,
            )
            existing_events += 1

    for row in allocated_rows:
        upsert_event(row, _fy_name_for_date(row.start_date))

    for row in unallocated_rows:
        upsert_event(row, args.unallocated_financial_year)

    print(f"Workbook: {workbook_path}")
    print(f"Allocated rows processed: {len(allocated_rows)}")
    print(f"Unallocated rows processed: {len(unallocated_rows)}")
    print(f"Events created: {created_events}")
    print(f"Events updated/already present: {existing_events}")
    print("Seed import completed successfully.")


if __name__ == "__main__":
    run()
