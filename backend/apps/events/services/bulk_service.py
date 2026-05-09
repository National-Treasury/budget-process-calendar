from django.db import transaction

from apps.audits.services import create_audit_log
from apps.common.permissions import ensure_process_admin_can_access_process_type
from apps.events.models import CalendarEvent
from apps.events.services.event_change_service import EventChangeServiceInstance
from apps.events.services.workflow_service import WorkflowService, WorkflowValidationError
from apps.integrations.services.outlook_service import OutlookServiceInstance


@transaction.atomic
def bulk_create_events(*, events_data: list[dict], actor):
    events = []
    for event_data in events_data:
        ensure_process_admin_can_access_process_type(actor, getattr(event_data["process_type"], "id", None))
        WorkflowService.validate_financial_year_writable(event_data["financial_year"])
        events.append(
            CalendarEvent(
                **event_data,
                created_by=actor,
                updated_by=actor,
            )
        )
    created_events = CalendarEvent.objects.bulk_create(events)
    for event in created_events:
        EventChangeServiceInstance.log_created(event=event, changed_by=actor, change_reason="bulk_create")
        create_audit_log(actor, "CREATE", event, metadata={"mode": "bulk"})
        try:
            OutlookServiceInstance.sync_event_created(event=event, owner_user=actor)
        except Exception:  # noqa: BLE001
            pass
    return created_events


@transaction.atomic
def bulk_update_events(*, event_ids: list[int], actor, **updates):
    events = list(CalendarEvent.objects.select_related("financial_year").filter(id__in=event_ids))
    updated_count = 0
    for event in events:
        ensure_process_admin_can_access_process_type(actor, event.process_type_id)
        WorkflowService.validate_event_editable(event, actor)
        if "status" in updates:
            WorkflowService.apply_status_transition(event, updates["status"], actor)
        if "reminder_days" in updates:
            event.reminder_days = updates["reminder_days"]
        if "reminder_priority" in updates:
            event.reminder_priority = updates["reminder_priority"]
        event.updated_by = actor
        event.save()
        create_audit_log(actor, "UPDATE", event, metadata={"mode": "bulk"})
        updated_count += 1
    return updated_count


@transaction.atomic
def bulk_delete_events(*, event_ids: list[int], actor):
    queryset = CalendarEvent.objects.select_related("financial_year").filter(id__in=event_ids)
    events = list(queryset)
    rejected = []
    deleted_count = 0
    for event in events:
        try:
            ensure_process_admin_can_access_process_type(actor, event.process_type_id)
            WorkflowService.validate_event_editable(event, actor)
        except (WorkflowValidationError, Exception) as error:
            rejected.append({"event_id": event.id, "reason": str(error)})
            continue

        event._history_changed_by = actor
        event.delete()
        create_audit_log(actor, "DELETE", event, metadata={"mode": "bulk"})
        deleted_count += 1

    return {
        "deleted_count": deleted_count,
        "rejected_count": len(rejected),
        "rejected": rejected,
    }
