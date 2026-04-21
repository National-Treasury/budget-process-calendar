from __future__ import annotations

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone as django_timezone

from apps.audits.services import create_audit_log
from apps.calendar_master.models import FinancialYear
from apps.events.models import CalendarEvent
from apps.events.services.workflow_service import WorkflowService
from apps.governance.models import ApprovalRequest


class ApprovalValidationError(ValueError):
    pass


class ApprovalService:
    ADMIN_ROLES = {"SUPER_ADMIN", "CALENDAR_ADMIN"}

    @staticmethod
    def _resolve_assigned_approver(assigned_approver_id: int | None):
        if not assigned_approver_id:
            return None
        user_model = get_user_model()
        approver = user_model.objects.filter(pk=assigned_approver_id).first()
        if not approver:
            raise ApprovalValidationError("Assigned approver does not exist.")
        if approver.role not in {"SUPER_ADMIN", "CALENDAR_ADMIN"}:
            raise ApprovalValidationError("Assigned approver must be CALENDAR_ADMIN or SUPER_ADMIN.")
        return approver

    @staticmethod
    def _resolve_related_entities(payload: dict):
        related_event = None
        related_financial_year = None
        if payload.get("related_event_id"):
            related_event = CalendarEvent.objects.select_related("financial_year").filter(pk=payload["related_event_id"]).first()
            if not related_event:
                raise ApprovalValidationError("Related event does not exist.")
        if payload.get("related_financial_year_id"):
            related_financial_year = FinancialYear.objects.filter(pk=payload["related_financial_year_id"]).first()
            if not related_financial_year:
                raise ApprovalValidationError("Related financial year does not exist.")
        return related_event, related_financial_year

    @classmethod
    def submit_approval_request(cls, *, payload: dict, user):
        related_event, related_financial_year = cls._resolve_related_entities(payload)
        assigned_approver = cls._resolve_assigned_approver(payload.get("assigned_approver_id"))

        approval_request = ApprovalRequest.objects.create(
            approval_type=payload["approval_type"],
            status="pending",
            requested_by=user,
            assigned_approver=assigned_approver,
            related_event=related_event,
            related_financial_year=related_financial_year,
            change_summary=payload["change_summary"],
            requested_payload=payload.get("requested_payload", {}),
        )
        create_audit_log(user, "CREATE", approval_request, metadata={"mode": "approval_submit"})
        return approval_request

    @classmethod
    def _ensure_pending(cls, approval_request: ApprovalRequest):
        if approval_request.status != "pending":
            raise ApprovalValidationError("Only pending approval requests can be actioned.")

    @classmethod
    def _ensure_approver_allowed(cls, *, approval_request: ApprovalRequest, approver):
        if approver.role not in cls.ADMIN_ROLES:
            raise ApprovalValidationError("Only CALENDAR_ADMIN or SUPER_ADMIN users may approve requests.")
        if approval_request.requested_by_id == approver.id and approver.role != "SUPER_ADMIN":
            raise ApprovalValidationError("Requesters cannot approve their own requests unless they are SUPER_ADMIN.")
        if approval_request.assigned_approver_id and approval_request.assigned_approver_id != approver.id and approver.role != "SUPER_ADMIN":
            raise ApprovalValidationError("This request is assigned to another approver.")

    @classmethod
    def _apply_event_update(cls, *, approval_request: ApprovalRequest, approver):
        event = approval_request.related_event
        if not event:
            raise ApprovalValidationError("Related event was not found for this approval request.")

        updates = approval_request.requested_payload or {}
        allowed_fields = {
            "title",
            "description",
            "start_date",
            "end_date",
            "reminder_days",
            "status",
            "process_owner",
            "process_type",
            "all_day",
        }
        normalized = {key: value for key, value in updates.items() if key in allowed_fields}
        if not normalized:
            raise ApprovalValidationError("No valid update fields were supplied in requested_payload.")

        previous_status = event.status
        for key, value in normalized.items():
            if key in {"process_owner", "process_type"}:
                setattr(event, f"{key}_id", value)
            else:
                setattr(event, key, value)

        if "status" in normalized and normalized["status"] != previous_status:
            WorkflowService.apply_status_transition(event, normalized["status"], approver)

        event.updated_by = approver
        event.save()
        create_audit_log(
            approver,
            "UPDATE",
            event,
            metadata={"mode": "approval_apply_event_update", "approval_request_id": approval_request.id},
        )
        return {"event_id": event.id, "applied_fields": sorted(normalized.keys())}

    @classmethod
    def _apply_event_delete(cls, *, approval_request: ApprovalRequest, approver):
        event = approval_request.related_event
        if not event:
            raise ApprovalValidationError("Related event was not found for this approval request.")
        event_id = event.id
        create_audit_log(
            approver,
            "DELETE",
            event,
            metadata={"mode": "approval_apply_event_delete", "approval_request_id": approval_request.id},
        )
        event.delete()
        return {"event_id": event_id, "deleted": True}

    @classmethod
    def _apply_year_unlock(cls, *, approval_request: ApprovalRequest, approver):
        financial_year = approval_request.related_financial_year
        if not financial_year:
            raise ApprovalValidationError("Related financial year was not found for this approval request.")
        financial_year.is_locked = False
        financial_year.locked_at = None
        financial_year.locked_by = None
        financial_year.save(update_fields=["is_locked", "locked_at", "locked_by", "updated_at"])
        create_audit_log(
            approver,
            "UPDATE",
            financial_year,
            metadata={"mode": "approval_apply_financial_year_unlock", "approval_request_id": approval_request.id},
        )
        return {"financial_year_id": financial_year.id, "is_locked": financial_year.is_locked}

    @classmethod
    def _apply_year_unarchive(cls, *, approval_request: ApprovalRequest, approver):
        financial_year = approval_request.related_financial_year
        if not financial_year:
            raise ApprovalValidationError("Related financial year was not found for this approval request.")
        financial_year.is_archived = False
        financial_year.archived_at = None
        financial_year.archived_by = None
        financial_year.save(update_fields=["is_archived", "archived_at", "archived_by", "updated_at"])
        create_audit_log(
            approver,
            "UPDATE",
            financial_year,
            metadata={"mode": "approval_apply_financial_year_unarchive", "approval_request_id": approval_request.id},
        )
        return {"financial_year_id": financial_year.id, "is_archived": financial_year.is_archived}

    @classmethod
    def _apply_bulk_status_override(cls, *, approval_request: ApprovalRequest, approver):
        payload = approval_request.requested_payload or {}
        event_ids = payload.get("event_ids", [])
        status = payload.get("status")
        if not event_ids or not status:
            raise ApprovalValidationError("Bulk status override payload must include event_ids and status.")
        events = CalendarEvent.objects.filter(id__in=event_ids).select_related("financial_year")
        updated = 0
        for event in events:
            previous_status = event.status
            if previous_status == status:
                continue
            WorkflowService.apply_status_transition(event, status, approver)
            event.updated_by = approver
            event.save()
            updated += 1
        return {"requested_count": len(event_ids), "updated_count": updated}

    @classmethod
    def _apply_approved_change(cls, *, approval_request: ApprovalRequest, approver):
        approval_type = approval_request.approval_type
        if approval_type == "event_update":
            return cls._apply_event_update(approval_request=approval_request, approver=approver)
        if approval_type == "event_delete":
            return cls._apply_event_delete(approval_request=approval_request, approver=approver)
        if approval_type == "financial_year_unlock":
            return cls._apply_year_unlock(approval_request=approval_request, approver=approver)
        if approval_type == "financial_year_unarchive":
            return cls._apply_year_unarchive(approval_request=approval_request, approver=approver)
        if approval_type == "bulk_status_override":
            return cls._apply_bulk_status_override(approval_request=approval_request, approver=approver)
        raise ApprovalValidationError("Unsupported approval type.")

    @classmethod
    @transaction.atomic
    def approve_request(cls, *, request_id: int, approver, notes: str | None = None):
        approval_request = ApprovalRequest.objects.select_related(
            "requested_by",
            "assigned_approver",
            "related_event",
            "related_financial_year",
        ).get(pk=request_id)
        cls._ensure_pending(approval_request)
        cls._ensure_approver_allowed(approval_request=approval_request, approver=approver)

        execution_result = cls._apply_approved_change(approval_request=approval_request, approver=approver)
        approval_request.status = "approved"
        approval_request.decision_notes = notes or ""
        approval_request.decided_by = approver
        approval_request.decided_at = django_timezone.now()
        approval_request.save(update_fields=["status", "decision_notes", "decided_by", "decided_at", "updated_at"])
        create_audit_log(
            approver,
            "UPDATE",
            approval_request,
            metadata={"mode": "approval_approve", "execution_result": execution_result},
        )
        try:
            from apps.notifications.services.notification_service import NotificationServiceInstance

            NotificationServiceInstance.notify_approval_status_update(approval_request=approval_request)
        except Exception:  # noqa: BLE001
            pass
        return approval_request, execution_result

    @classmethod
    @transaction.atomic
    def reject_request(cls, *, request_id: int, approver, notes: str):
        approval_request = ApprovalRequest.objects.select_related("requested_by", "assigned_approver").get(pk=request_id)
        cls._ensure_pending(approval_request)
        cls._ensure_approver_allowed(approval_request=approval_request, approver=approver)
        if not notes.strip():
            raise ApprovalValidationError("Decision notes are required when rejecting a request.")
        approval_request.status = "rejected"
        approval_request.decision_notes = notes
        approval_request.decided_by = approver
        approval_request.decided_at = django_timezone.now()
        approval_request.save(update_fields=["status", "decision_notes", "decided_by", "decided_at", "updated_at"])
        create_audit_log(approver, "UPDATE", approval_request, metadata={"mode": "approval_reject"})
        try:
            from apps.notifications.services.notification_service import NotificationServiceInstance

            NotificationServiceInstance.notify_approval_status_update(approval_request=approval_request)
        except Exception:  # noqa: BLE001
            pass
        return approval_request

    @classmethod
    @transaction.atomic
    def cancel_request(cls, *, request_id: int, user):
        approval_request = ApprovalRequest.objects.select_related("requested_by").get(pk=request_id)
        cls._ensure_pending(approval_request)
        if approval_request.requested_by_id != user.id and user.role not in cls.ADMIN_ROLES:
            raise ApprovalValidationError("Only the requester or an administrator can cancel this request.")

        approval_request.status = "cancelled"
        approval_request.decided_by = user
        approval_request.decided_at = django_timezone.now()
        approval_request.decision_notes = "Cancelled by requester" if approval_request.requested_by_id == user.id else "Cancelled by admin"
        approval_request.save(update_fields=["status", "decided_by", "decided_at", "decision_notes", "updated_at"])
        create_audit_log(user, "UPDATE", approval_request, metadata={"mode": "approval_cancel"})
        try:
            from apps.notifications.services.notification_service import NotificationServiceInstance

            NotificationServiceInstance.notify_approval_status_update(approval_request=approval_request)
        except Exception:  # noqa: BLE001
            pass
        return approval_request


ApprovalServiceInstance = ApprovalService()
