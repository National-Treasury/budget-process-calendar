from datetime import timedelta

from django.db import transaction

from apps.audits.services import create_audit_log
from apps.common.permissions import ensure_process_admin_can_access_process_type
from apps.events.models import CalendarEvent
from apps.events.services.workflow_service import WorkflowService, WorkflowValidationError


class BulkAdjustmentService:
    @staticmethod
    @transaction.atomic
    def bulk_shift_dates(event_ids: list[int], shift_days: int, actor):
        events = CalendarEvent.objects.select_related("financial_year").filter(id__in=event_ids)
        updated_count = 0
        rejected = []

        for event in events:
            try:
                ensure_process_admin_can_access_process_type(actor, event.process_type_id)
                WorkflowService.validate_event_editable(event, actor)
            except WorkflowValidationError as error:
                rejected.append({"event_id": event.id, "reason": str(error)})
                continue
            except Exception as error:  # noqa: BLE001
                rejected.append({"event_id": event.id, "reason": str(error)})
                continue
            if not event.start_date:
                rejected.append({"event_id": event.id, "reason": "Unallocated events do not have dates to shift."})
                continue

            next_start_date = event.start_date + timedelta(days=shift_days)
            next_end_date = event.end_date + timedelta(days=shift_days) if event.end_date else None
            try:
                WorkflowService.validate_not_past_date(next_start_date, actor=actor)
                if next_end_date:
                    WorkflowService.validate_not_past_date(next_end_date, actor=actor)
            except WorkflowValidationError as error:
                rejected.append({"event_id": event.id, "reason": str(error)})
                continue

            event.start_date = next_start_date
            if event.end_date:
                event.end_date = next_end_date
            event.updated_by = actor
            event.save(update_fields=["start_date", "end_date", "updated_by", "updated_at"])
            create_audit_log(actor, "UPDATE", event, metadata={"mode": "bulk_shift_dates", "shift_days": shift_days})
            updated_count += 1

        return {
            "updated_count": updated_count,
            "rejected_count": len(rejected),
            "rejected": rejected,
        }

    @staticmethod
    @transaction.atomic
    def bulk_update_fields(event_ids: list[int], updates: dict, actor):
        supported_fields = {"process_owner", "process_type", "reminder_days", "reminder_priority", "status"}
        normalized_updates = {field: value for field, value in updates.items() if field in supported_fields}
        if not normalized_updates:
            return {"updated_count": 0, "rejected_count": 0, "rejected": []}

        events = list(CalendarEvent.objects.select_related("financial_year").filter(id__in=event_ids))
        updated_count = 0
        rejected = []

        for event in events:
            try:
                ensure_process_admin_can_access_process_type(actor, event.process_type_id)
                if "process_type" in normalized_updates:
                    ensure_process_admin_can_access_process_type(actor, normalized_updates["process_type"])
                WorkflowService.validate_event_editable(event, actor)
                if "status" in normalized_updates:
                    WorkflowService.apply_status_transition(event, normalized_updates["status"], actor)
            except WorkflowValidationError as error:
                rejected.append({"event_id": event.id, "reason": str(error)})
                continue
            except Exception as error:  # noqa: BLE001
                rejected.append({"event_id": event.id, "reason": str(error)})
                continue

            if "process_owner" in normalized_updates:
                event.process_owner_id = normalized_updates["process_owner"]
            if "process_type" in normalized_updates:
                event.process_type_id = normalized_updates["process_type"]
            if "reminder_days" in normalized_updates:
                event.reminder_days = normalized_updates["reminder_days"]
            if "reminder_priority" in normalized_updates:
                event.reminder_priority = normalized_updates["reminder_priority"]

            event.updated_by = actor
            event.save()
            create_audit_log(actor, "UPDATE", event, metadata={"mode": "bulk_update_fields", "updates": normalized_updates})
            updated_count += 1

        return {
            "updated_count": updated_count,
            "rejected_count": len(rejected),
            "rejected": rejected,
        }


BulkAdjustmentServiceInstance = BulkAdjustmentService()
