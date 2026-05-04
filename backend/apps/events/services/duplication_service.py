from apps.events.models import CalendarEvent
from apps.events.services.workflow_service import WorkflowService


def duplicate_event(*, event: CalendarEvent, actor) -> CalendarEvent:
    WorkflowService.validate_event_editable(event, actor)
    return CalendarEvent.objects.create(
        title=f"{event.title} (Copy)",
        description=event.description,
        start_date=event.start_date,
        end_date=event.end_date,
        is_unallocated=event.is_unallocated,
        unallocated_window=event.unallocated_window,
        summary_item=event.summary_item,
        all_day=event.all_day,
        financial_year=event.financial_year,
        process_type=event.process_type,
        process_owner=event.process_owner,
        reminder_days=event.reminder_days,
        reminder_priority=event.reminder_priority,
        status=event.status,
        source_event=event,
        duplicated_from_financial_year=event.financial_year,
        created_by=actor,
        updated_by=actor,
    )
