from calendar import monthrange
from datetime import date, timedelta

from django.db import transaction

from apps.events.models import CalendarEvent, RecurringEvent
from apps.events.services.event_change_service import EventChangeServiceInstance
from apps.events.services.workflow_service import WorkflowService
from apps.integrations.services.outlook_service import OutlookServiceInstance


def add_months(value: date, months: int) -> date:
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    day = min(value.day, monthrange(year, month)[1])
    return date(year, month, day)


def shift_date(value: date, recurrence_type: str, interval: int) -> date:
    if recurrence_type == "daily":
        return value + timedelta(days=interval)
    if recurrence_type == "weekly":
        return value + timedelta(weeks=interval)
    if recurrence_type == "monthly":
        return add_months(value, interval)
    raise ValueError(f"Unsupported recurrence type: {recurrence_type}")


def preview_recurrence_dates(base_start_date: date, recurrence_type: str, interval: int, end_date: date) -> list[date]:
    dates: list[date] = []
    next_start = shift_date(base_start_date, recurrence_type, interval)

    while next_start <= end_date:
        dates.append(next_start)
        next_start = shift_date(next_start, recurrence_type, interval)

    return dates


def generate_recurring_instances(recurring_event: RecurringEvent, actor) -> list[CalendarEvent]:
    base_event = recurring_event.base_event
    duration = None
    if base_event.end_date:
        duration = base_event.end_date - base_event.start_date

    preview_dates = preview_recurrence_dates(
        base_start_date=base_event.start_date,
        recurrence_type=recurring_event.recurrence_type,
        interval=recurring_event.interval,
        end_date=recurring_event.end_date,
    )

    generated_events = [
        CalendarEvent(
            title=base_event.title,
            description=base_event.description,
            start_date=start_date,
            end_date=start_date + duration if duration is not None else None,
            all_day=base_event.all_day,
            financial_year=base_event.financial_year,
            process_type=base_event.process_type,
            process_owner=base_event.process_owner,
            reminder_days=base_event.reminder_days,
            reminder_priority=base_event.reminder_priority,
            status=base_event.status,
            recurring_event=recurring_event,
            created_by=actor,
            updated_by=actor,
        )
        for start_date in preview_dates
    ]

    created_events = CalendarEvent.objects.bulk_create(generated_events)
    for generated in created_events:
        EventChangeServiceInstance.log_created(event=generated, changed_by=actor, change_reason="recurrence_generated")
        try:
            OutlookServiceInstance.sync_event_created(event=generated, owner_user=actor)
        except Exception:  # noqa: BLE001
            pass
    return created_events


@transaction.atomic
def create_recurring_event(*, base_event: CalendarEvent, recurrence_type: str, interval: int, end_date: date, actor):
    WorkflowService.validate_event_editable(base_event, actor)
    recurring_event = RecurringEvent.objects.create(
        base_event=base_event,
        recurrence_type=recurrence_type,
        interval=interval,
        end_date=end_date,
    )
    generated_events = generate_recurring_instances(recurring_event, actor)
    return recurring_event, generated_events
