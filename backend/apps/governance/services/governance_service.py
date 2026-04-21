from __future__ import annotations

from apps.events.models import CalendarEvent


class GovernanceApprovalRequiredError(ValueError):
    def __init__(self, approval_type: str, message: str):
        self.approval_type = approval_type
        super().__init__(message)


class GovernanceService:
    @staticmethod
    def requires_approval_for_event_update(*, event: CalendarEvent, actor) -> bool:
        if actor.role in {"SUPER_ADMIN", "CALENDAR_ADMIN"}:
            return False
        return event.status in {"completed", "cancelled"} or event.financial_year.is_locked or event.financial_year.is_archived

    @staticmethod
    def requires_approval_for_event_delete(*, event: CalendarEvent, actor) -> bool:
        if actor.role in {"SUPER_ADMIN", "CALENDAR_ADMIN"}:
            return False
        return event.status in {"completed", "cancelled"} or event.financial_year.is_locked or event.financial_year.is_archived

    @staticmethod
    def requires_approval_for_bulk_status_override(*, events, actor) -> bool:
        if actor.role in {"SUPER_ADMIN", "CALENDAR_ADMIN"}:
            return False
        return any(event.status in {"completed", "cancelled"} for event in events)

    @classmethod
    def validate_event_update_allowed(cls, *, event: CalendarEvent, actor):
        if cls.requires_approval_for_event_update(event=event, actor=actor):
            raise GovernanceApprovalRequiredError(
                "event_update",
                "This protected event change requires approval. Submit an approval request to proceed.",
            )

    @classmethod
    def validate_event_delete_allowed(cls, *, event: CalendarEvent, actor):
        if cls.requires_approval_for_event_delete(event=event, actor=actor):
            raise GovernanceApprovalRequiredError(
                "event_delete",
                "Deleting this protected event requires approval. Submit an approval request to proceed.",
            )


GovernanceServiceInstance = GovernanceService()
