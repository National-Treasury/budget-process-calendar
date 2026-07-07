from dataclasses import dataclass
from datetime import date, datetime
import re
from typing import Iterable

from django.db import transaction
from openpyxl import load_workbook

from apps.accounts.models import User
from apps.calendar_master.models import FinancialYear, ProcessOwner, ProcessType
from apps.events.models import CalendarEvent
from apps.notifications.services.notification_service import NotificationServiceInstance

PROCESS_TYPE_COLOR_OPTIONS = [
    "#8c1603",
    "#166534",
    "#1d4ed8",
    "#b45309",
    "#7c3aed",
    "#0f766e",
    "#be123c",
    "#4338ca",
    "#4d7c0f",
    "#0e7490",
    "#c2410c",
    "#a21caf",
    "#047857",
    "#db2777",
    "#0284c7",
    "#334155",
]
DEFAULT_PROCESS_TYPE_COLOR = "#8c1603"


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
    text_value = _text(value)
    for date_format in ("%m/%d/%Y", "%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(text_value, date_format).date()
        except ValueError:
            continue
    return None


def _parse_reminder_days(value: object) -> int:
    text_value = _text(value).lower()
    if not text_value or text_value == "no reminder":
        return 0
    digits = "".join(ch for ch in text_value if ch.isdigit())
    return int(digits) if digits else 0


def _header_key(value: object) -> str:
    return re.sub(r"[^a-z0-9]+", "", _text(value).lower())


def _owner_email_from_name(name: str) -> str:
    if re.search(r"\s[/&]\s|\s+and\s+", name, flags=re.IGNORECASE):
        return ""
    parts = [re.sub(r"[^a-z0-9-]+", "", part.lower()) for part in name.split()]
    parts = [part for part in parts if part]
    if len(parts) < 2:
        return ""
    return f"{'.'.join(parts)}@treasury.gov.za"


def _owner_name_parts(name: str) -> tuple[str, str]:
    parts = [part for part in name.split() if part]
    if len(parts) < 2:
        return name, ""
    return parts[0], " ".join(parts[1:])


def _parse_process_category(value: object) -> str:
    text_value = _text(value).lower()
    if text_value in {"e", "ext", "external"}:
        return "external"
    if text_value in {"i", "int", "internal"}:
        return "internal"
    return "internal"


def _parse_summary_item(value: object) -> bool:
    return _header_key(value) == "s"


def _build_column_map(sheet, *, allocated: bool) -> tuple[dict[str, int], int, bool]:
    first_row = [cell.value for cell in sheet[1]]
    second_row = [cell.value for cell in sheet[2]] if sheet.max_row >= 2 else []
    has_owner_subheaders = any(_header_key(value) in {"name", "cd", "division"} for value in second_row)
    has_owner_name_header = any(_header_key(value) == "processownername" for value in first_row)
    data_start_row = 3 if has_owner_subheaders else 2

    column_map: dict[str, int] = {}
    for index, value in enumerate(first_row):
        key = _header_key(value)
        if allocated and key in {"selectday", "date", "startdate"}:
            column_map["start_date"] = index
        elif not allocated and key == "selectmonth":
            column_map["month"] = index
        elif not allocated and key == "setdate":
            column_map["set_date"] = index
        elif key == "processname":
            column_map["title"] = index
        elif key == "processtype":
            column_map["process_type"] = index
        elif key == "processdescription":
            column_map["description"] = index
        elif key == "processowner":
            column_map["process_owner"] = index
        elif key == "processownername":
            column_map["process_owner"] = index
        elif key == "processownercd":
            column_map["cd"] = index
        elif key == "processownerdivision":
            column_map["division"] = index
        elif key == "reminder":
            column_map["reminder"] = index
        elif key in {"internalorexternal", "internalexternal", "externalorinternal", "ie", "iore", "intext", "processcategory", "category"}:
            column_map["process_category"] = index
        elif key in {"summ", "summary", "summaryitem", "keyprocess", "keyprocesses"}:
            column_map["summary_item"] = index
        elif key == "cd":
            column_map["cd"] = index
        elif key == "division":
            column_map["division"] = index

    for index, value in enumerate(second_row):
        key = _header_key(value)
        if key == "name":
            column_map["process_owner"] = index
        elif key == "cd":
            column_map["cd"] = index
        elif key == "division":
            column_map["division"] = index
        elif key in {"internalorexternal", "internalexternal", "externalorinternal", "ie", "iore", "intext", "processcategory", "category"}:
            column_map["process_category"] = index
        elif key in {"summ", "summary", "summaryitem", "keyprocess", "keyprocesses"}:
            column_map["summary_item"] = index

    return column_map, data_start_row, has_owner_subheaders or has_owner_name_header


def _cell(row: tuple[object, ...], column_map: dict[str, int], key: str) -> object:
    index = column_map.get(key)
    if index is None or index >= len(row):
        return None
    return row[index]


def _fy_name_for_date(start: date) -> str:
    if start.month >= 4:
        return f"{start.year}/{str(start.year + 1)[2:]}"
    return f"{start.year - 1}/{str(start.year)[2:]}"


@dataclass
class UploadRow:
    title: str
    process_type: str
    process_owner: str
    process_owner_cd: str
    process_owner_division: str
    description: str
    reminder_days: int
    start_date: date | None
    is_unallocated: bool
    unallocated_window: str
    process_category: str
    summary_item: bool


def _read_allocated_sheet_rows(sheet) -> list[UploadRow]:
    column_map, data_start_row, _ = _build_column_map(sheet, allocated=True)

    rows: list[UploadRow] = []
    for row in sheet.iter_rows(min_row=data_start_row, values_only=True):
        raw_start_date = _cell(row, column_map, "start_date")
        start_date = _to_date(raw_start_date)
        date_window = _text(raw_start_date) if not start_date else ""
        title = _text(_cell(row, column_map, "title"))
        process_type = _text(_cell(row, column_map, "process_type"))
        description = _text(_cell(row, column_map, "description"))
        process_owner = _text(_cell(row, column_map, "process_owner"))
        process_owner_cd = _text(_cell(row, column_map, "cd"))
        process_owner_division = _text(_cell(row, column_map, "division"))
        reminder_days = _parse_reminder_days(_cell(row, column_map, "reminder"))
        process_category = _parse_process_category(_cell(row, column_map, "process_category"))
        summary_item = _parse_summary_item(_cell(row, column_map, "summary_item"))
        if not (title and process_type and process_owner):
            continue
        is_unallocated = start_date is None
        rows.append(
            UploadRow(
                title=title,
                process_type=process_type,
                process_owner=process_owner,
                process_owner_cd=process_owner_cd,
                process_owner_division=process_owner_division,
                description=description,
                reminder_days=reminder_days,
                start_date=start_date,
                is_unallocated=is_unallocated,
                unallocated_window=date_window or "Not specified" if is_unallocated else "",
                process_category=process_category,
                summary_item=summary_item,
            )
        )
    return rows


def _read_allocated_rows(workbook) -> list[UploadRow]:
    if "Allocated Dates" in workbook.sheetnames:
        return _read_allocated_sheet_rows(workbook["Allocated Dates"])

    rows: list[UploadRow] = []
    for sheet in workbook.worksheets:
        if sheet.title == "Unallocated Dates":
            continue
        rows.extend(_read_allocated_sheet_rows(sheet))
    return rows


def _read_unallocated_sheet_rows(sheet) -> list[UploadRow]:
    column_map, data_start_row, _ = _build_column_map(sheet, allocated=False)

    rows: list[UploadRow] = []
    for row in sheet.iter_rows(min_row=data_start_row, values_only=True):
        month = _text(_cell(row, column_map, "month"))
        set_date = _text(_cell(row, column_map, "set_date"))
        title = _text(_cell(row, column_map, "title"))
        process_type = _text(_cell(row, column_map, "process_type"))
        description = _text(_cell(row, column_map, "description"))
        process_owner = _text(_cell(row, column_map, "process_owner"))
        process_owner_cd = _text(_cell(row, column_map, "cd"))
        process_owner_division = _text(_cell(row, column_map, "division"))
        reminder_days = _parse_reminder_days(_cell(row, column_map, "reminder"))
        process_category = _parse_process_category(_cell(row, column_map, "process_category"))
        summary_item = _parse_summary_item(_cell(row, column_map, "summary_item"))
        if not (title and process_type and process_owner):
            continue
        unallocated_window = ""
        if month or set_date:
            unallocated_window = f"Month={month or 'N/A'}; SetDate={set_date or 'N/A'}"
        rows.append(
            UploadRow(
                title=title,
                process_type=process_type,
                process_owner=process_owner,
                process_owner_cd=process_owner_cd,
                process_owner_division=process_owner_division,
                description=description,
                reminder_days=reminder_days,
                start_date=None,
                is_unallocated=True,
                unallocated_window=unallocated_window or "Not specified",
                process_category=process_category,
                summary_item=summary_item,
            )
        )
    return rows


def _read_unallocated_rows(workbook) -> list[UploadRow]:
    if "Unallocated Dates" not in workbook.sheetnames:
        return []
    return _read_unallocated_sheet_rows(workbook["Unallocated Dates"])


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


def _next_process_type_color(used_colors: Iterable[str]) -> str:
    normalized_used_colors = {color.lower() for color in used_colors if color}
    for color in PROCESS_TYPE_COLOR_OPTIONS:
        if color.lower() not in normalized_used_colors:
            return color
    return DEFAULT_PROCESS_TYPE_COLOR


def _unique_rows_by_owner(rows: Iterable[UploadRow]) -> dict[str, UploadRow]:
    owner_rows: dict[str, UploadRow] = {}
    for row in rows:
        owner_rows.setdefault(row.process_owner, row)
    return owner_rows


@transaction.atomic
def import_budget_workbook(*, file_obj, actor: User, unallocated_financial_year: str) -> dict:
    workbook = load_workbook(file_obj, data_only=True)
    allocated_rows = _read_allocated_rows(workbook)
    unallocated_rows = _read_unallocated_rows(workbook)
    all_rows = allocated_rows + unallocated_rows
    if not (allocated_rows or unallocated_rows):
        raise ValueError(
            "Workbook must contain an 'Allocated Dates' or 'Unallocated Dates' sheet, "
            "or another sheet with process upload headers and blank or approximate dates."
        )

    for fy_name in sorted(_iter_financial_year_names(allocated_rows, unallocated_financial_year)):
        _ensure_financial_year(fy_name)

    # Treat each workbook upload as a full refresh of process event data and related lookup records.
    CalendarEvent.objects.all().delete()
    ProcessOwner.objects.all().delete()
    ProcessType.objects.all().delete()

    created_events = 0
    updated_events = 0
    users_created = 0
    users_updated = 0
    process_types_created = 0
    process_types_updated = 0
    process_owners_created = 0
    process_owners_updated = 0

    process_admin_users_by_owner: dict[str, User] = {}
    process_types_by_name: dict[str, ProcessType] = {}
    process_owners_by_name: dict[str, ProcessOwner] = {}

    def upsert_process_admin_users(rows: Iterable[UploadRow]) -> None:
        nonlocal users_created, users_updated
        for row in _unique_rows_by_owner(rows).values():
            process_owner_email = _owner_email_from_name(row.process_owner)
            if not process_owner_email:
                continue

            first_name, last_name = _owner_name_parts(row.process_owner)
            user, created = User.objects.get_or_create(
                email__iexact=process_owner_email,
                defaults={
                    "email": process_owner_email,
                    "first_name": first_name,
                    "last_name": last_name,
                    "role": "PROCESS_ADMIN",
                    "is_active": True,
                },
            )
            if created:
                user.set_unusable_password()
                user.save(update_fields=["password"])
                users_created += 1
            else:
                protected_roles = {"SUPER_ADMIN", "CALENDAR_ADMIN"}
                update_fields: list[str] = []
                if user.first_name != first_name:
                    user.first_name = first_name
                    update_fields.append("first_name")
                if user.last_name != last_name:
                    user.last_name = last_name
                    update_fields.append("last_name")
                if user.role not in protected_roles and user.role != "PROCESS_ADMIN":
                    user.role = "PROCESS_ADMIN"
                    update_fields.append("role")
                if not user.is_active:
                    user.is_active = True
                    update_fields.append("is_active")
                if update_fields:
                    user.save(update_fields=update_fields + ["updated_at"])
                    users_updated += 1
            process_admin_users_by_owner[row.process_owner] = user

    def upsert_process_types(rows: Iterable[UploadRow]) -> None:
        nonlocal process_types_created, process_types_updated
        used_colors: list[str] = list(ProcessType.objects.values_list("color", flat=True))
        for process_type_name in sorted({row.process_type for row in rows}):
            process_type, created = ProcessType.objects.get_or_create(
                name=process_type_name,
                defaults={"color": _next_process_type_color(used_colors)},
            )
            if created:
                process_types_created += 1
                used_colors.append(process_type.color)
            elif not process_type.is_active:
                process_type.is_active = True
                process_type.save(update_fields=["is_active", "updated_at"])
                process_types_updated += 1
            process_types_by_name[process_type_name] = process_type

    def upsert_process_owners(rows: Iterable[UploadRow]) -> None:
        nonlocal process_owners_created, process_owners_updated
        for row in _unique_rows_by_owner(rows).values():
            process_owner, created = ProcessOwner.objects.get_or_create(
                name=row.process_owner,
                defaults={
                    "cd": row.process_owner_cd,
                    "division": row.process_owner_division,
                },
            )
            if created:
                process_owners_created += 1
            else:
                owner_updates: list[str] = []
                if row.process_owner_cd and process_owner.cd != row.process_owner_cd:
                    process_owner.cd = row.process_owner_cd
                    owner_updates.append("cd")
                if row.process_owner_division and process_owner.division != row.process_owner_division:
                    process_owner.division = row.process_owner_division
                    owner_updates.append("division")
                if owner_updates:
                    process_owner.save(update_fields=owner_updates + ["updated_at"])
                    process_owners_updated += 1
            process_owners_by_name[row.process_owner] = process_owner

    def link_ownership(rows: Iterable[UploadRow]) -> None:
        nonlocal users_updated
        linked_user_ids: set[tuple[int, int]] = set()
        linked_owner_ids: set[tuple[int, int]] = set()
        for row in rows:
            process_type = process_types_by_name[row.process_type]
            process_owner = process_owners_by_name[row.process_owner]

            owner_link = (process_owner.id, process_type.id)
            if owner_link not in linked_owner_ids and not process_owner.process_types.filter(id=process_type.id).exists():
                process_owner.process_types.add(process_type)
            linked_owner_ids.add(owner_link)

            user = process_admin_users_by_owner.get(row.process_owner)
            if not user:
                continue
            user_link = (user.id, process_type.id)
            if user_link not in linked_user_ids and not user.assigned_process_types.filter(id=process_type.id).exists():
                user.assigned_process_types.add(process_type)
                users_updated += 1
                NotificationServiceInstance.ensure_process_types_enabled_for_user(user=user, process_type_ids={process_type.id})
            linked_user_ids.add(user_link)

    def upsert_event(row: UploadRow, fy_name: str) -> None:
        nonlocal created_events, updated_events
        process_type = process_types_by_name[row.process_type]
        process_owner = process_owners_by_name[row.process_owner]
        financial_year = FinancialYear.objects.get(name=fy_name)
        existing_queryset = CalendarEvent.objects.filter(
            title=row.title,
            start_date=row.start_date,
            is_unallocated=row.is_unallocated,
            unallocated_window=row.unallocated_window,
            process_owner=process_owner,
            financial_year=financial_year,
        )
        existing_count = existing_queryset.count()
        if existing_count == 0:
            CalendarEvent.objects.create(
                title=row.title,
                start_date=row.start_date,
                is_unallocated=row.is_unallocated,
                unallocated_window=row.unallocated_window,
                process_owner=process_owner,
                financial_year=financial_year,
                description=row.description,
                process_type=process_type,
                end_date=None,
                summary_item=row.summary_item,
                all_day=True,
                process_category=row.process_category,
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
            unallocated_window=row.unallocated_window,
            summary_item=row.summary_item,
            all_day=True,
            process_category=row.process_category,
            reminder_days=row.reminder_days,
            reminder_priority="standard",
            status="active",
            updated_by=actor,
        )
        updated_events += existing_count

    upsert_process_admin_users(all_rows)
    upsert_process_types(all_rows)
    upsert_process_owners(all_rows)
    link_ownership(all_rows)

    for row in allocated_rows:
        upsert_event(row, _fy_name_for_date(row.start_date) if row.start_date else unallocated_financial_year)
    for row in unallocated_rows:
        upsert_event(row, unallocated_financial_year)

    return {
        "allocated_rows_processed": sum(1 for row in allocated_rows if not row.is_unallocated),
        "unallocated_rows_processed": sum(1 for row in allocated_rows if row.is_unallocated) + len(unallocated_rows),
        "events_created": created_events,
        "events_updated": updated_events,
        "process_admin_users_created": users_created,
        "process_admin_users_updated": users_updated,
        "process_types_created": process_types_created,
        "process_types_updated": process_types_updated,
        "process_owners_created": process_owners_created,
        "process_owners_updated": process_owners_updated,
    }
