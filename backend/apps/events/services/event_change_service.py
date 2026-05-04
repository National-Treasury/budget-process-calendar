from __future__ import annotations

from dataclasses import dataclass

from apps.events.models import CalendarEvent, EventHistory


@dataclass(frozen=True)
class FieldChange:
    field_name: str
    old_value: str
    new_value: str


class EventChangeService:
    TRACKED_FIELDS = [
        "title",
        "description",
        "unallocated_window",
        "start_date",
        "end_date",
        "is_unallocated",
        "summary_item",
        "all_day",
        "financial_year",
        "process_type",
        "process_owner",
        "reminder_days",
        "reminder_priority",
        "status",
    ]
    SIGNIFICANT_FIELDS = {"start_date", "end_date", "is_unallocated", "status", "process_owner", "process_type", "reminder_priority"}
    FK_VALUE_FIELDS = {
        "financial_year": "financial_year_id",
        "process_type": "process_type_id",
        "process_owner": "process_owner_id",
    }

    @classmethod
    def _normalize_value(cls, value) -> str:
        if value is None:
            return ""
        if hasattr(value, "isoformat"):
            return value.isoformat()
        if isinstance(value, bool):
            return "true" if value else "false"
        return str(value)

    @classmethod
    def snapshot(cls, event: CalendarEvent) -> dict[str, str]:
        state: dict[str, str] = {}
        for field_name in cls.TRACKED_FIELDS:
            value_field = cls.FK_VALUE_FIELDS.get(field_name, field_name)
            state[field_name] = cls._normalize_value(getattr(event, value_field, None))
        return state

    @classmethod
    def diff(cls, *, before: dict[str, str] | None, after: dict[str, str]) -> list[FieldChange]:
        if before is None:
            before = {}
        changes: list[FieldChange] = []
        for field_name in cls.TRACKED_FIELDS:
            old_value = before.get(field_name, "")
            new_value = after.get(field_name, "")
            if old_value == new_value:
                continue
            changes.append(FieldChange(field_name=field_name, old_value=old_value, new_value=new_value))
        return changes

    @staticmethod
    def _persist(
        *,
        event: CalendarEvent,
        action: str,
        changes: list[FieldChange],
        changed_by,
        change_reason: str = "",
    ) -> list[FieldChange]:
        if not changes:
            return []
        rows = [
            EventHistory(
                event=event,
                event_id_snapshot=event.id,
                field_name=change.field_name,
                old_value=change.old_value,
                new_value=change.new_value,
                action=action,
                changed_by=changed_by if getattr(changed_by, "is_authenticated", False) else None,
                change_reason=change_reason or "",
            )
            for change in changes
        ]
        EventHistory.objects.bulk_create(rows)
        return changes

    @classmethod
    def log_created(cls, *, event: CalendarEvent, changed_by, change_reason: str = "") -> list[FieldChange]:
        after = cls.snapshot(event)
        changes = [FieldChange(field_name=field, old_value="", new_value=after[field]) for field in cls.TRACKED_FIELDS]
        return cls._persist(event=event, action="create", changes=changes, changed_by=changed_by, change_reason=change_reason)

    @classmethod
    def log_updated(
        cls,
        *,
        event: CalendarEvent,
        previous_state: dict[str, str] | None,
        changed_by,
        change_reason: str = "",
    ) -> list[FieldChange]:
        after = cls.snapshot(event)
        changes = cls.diff(before=previous_state, after=after)
        return cls._persist(event=event, action="update", changes=changes, changed_by=changed_by, change_reason=change_reason)

    @classmethod
    def log_deleted(
        cls,
        *,
        event: CalendarEvent,
        changed_by,
        change_reason: str = "",
    ) -> list[FieldChange]:
        before = cls.snapshot(event)
        changes = [FieldChange(field_name=field, old_value=before[field], new_value="") for field in cls.TRACKED_FIELDS]
        return cls._persist(event=event, action="delete", changes=changes, changed_by=changed_by, change_reason=change_reason)

    @classmethod
    def significant_changes(cls, changes: list[FieldChange]) -> list[FieldChange]:
        return [change for change in changes if change.field_name in cls.SIGNIFICANT_FIELDS]


EventChangeServiceInstance = EventChangeService()
