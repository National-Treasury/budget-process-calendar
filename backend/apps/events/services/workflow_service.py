from datetime import timedelta

from django.db.models import Q
from django.utils import timezone

from apps.calendar_master.models import FinancialYear, Holiday
from apps.calendar_master.services.holiday_service import calculate_observed_date
from apps.events.models import CalendarEvent


class WorkflowValidationError(ValueError):
    pass


class WorkflowService:
    ADMIN_OVERRIDE_ROLES = {"SUPER_ADMIN", "CALENDAR_ADMIN"}
    PAST_DATE_OVERRIDE_ROLES = {"SUPER_ADMIN"}
    ALLOWED_TRANSITIONS = {
        "draft": {"active", "cancelled"},
        "active": {"completed", "cancelled"},
        "completed": {"active"},
        "cancelled": {"draft"},
    }

    @classmethod
    def validate_financial_year_writable(cls, financial_year: FinancialYear):
        if financial_year.is_archived:
            raise WorkflowValidationError("This financial year is archived and cannot be modified.")
        if financial_year.is_locked:
            raise WorkflowValidationError("This financial year is locked and cannot be modified.")

    @classmethod
    def validate_event_editable(cls, event: CalendarEvent, actor):
        cls.validate_financial_year_writable(event.financial_year)

        if event.status in {"completed", "cancelled"} and actor.role not in cls.ADMIN_OVERRIDE_ROLES:
            raise WorkflowValidationError("Only administrators can edit completed or cancelled events.")

    @classmethod
    def validate_status_transition(cls, event: CalendarEvent, new_status: str, actor):
        if new_status == event.status:
            return

        allowed_targets = cls.ALLOWED_TRANSITIONS.get(event.status, set())
        if new_status not in allowed_targets:
            raise WorkflowValidationError(f"Transition from {event.status} to {new_status} is not allowed.")

        if event.status in {"completed", "cancelled"} and actor.role not in cls.ADMIN_OVERRIDE_ROLES:
            raise WorkflowValidationError("Only administrators can perform this status override.")

    @classmethod
    def validate_workday(cls, dt):
        """
        Validates that a date is not a weekend or a public holiday.
        """
        # Saturday = 5, Sunday = 6
        if dt.weekday() >= 5:
            raise WorkflowValidationError(f"Processes cannot be scheduled on weekends ({dt.strftime('%A')}).")

        candidate_holidays = Holiday.objects.filter(
            is_public_holiday=True,
        ).filter(
            Q(date=dt) | Q(observed_date=dt) | Q(date=dt - timedelta(days=1))
        )
        for holiday in candidate_holidays:
            observed_date = calculate_observed_date(holiday.date, holiday.is_public_holiday, holiday.observed_date)
            if holiday.date == dt:
                raise WorkflowValidationError(f"Processes cannot be scheduled on a public holiday ({holiday.name}).")
            if observed_date == dt:
                raise WorkflowValidationError(
                    f"Processes cannot be scheduled on a public holiday (due to {holiday.name} falling on Sunday)."
                )

    @classmethod
    def validate_not_past_date(cls, dt, actor=None):
        if actor and getattr(actor, "role", None) in cls.PAST_DATE_OVERRIDE_ROLES:
            return
        if dt < timezone.localdate():
            raise WorkflowValidationError("Processes cannot be scheduled in the past.")

    @classmethod
    def apply_status_transition(cls, event: CalendarEvent, new_status: str, actor):
        cls.validate_status_transition(event, new_status, actor)
        if new_status != event.status:
            event.status = new_status
            event.status_changed_at = timezone.now()
            event.status_changed_by = actor


WorkflowServiceInstance = WorkflowService()
