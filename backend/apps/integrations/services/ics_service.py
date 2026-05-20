from __future__ import annotations

from datetime import timedelta
from datetime import timezone as dt_timezone

from django.utils import timezone

from apps.events.models import CalendarEvent


class ICSService:
    @staticmethod
    def _escape(value: str | None) -> str:
        if not value:
            return ""
        return (
            value.replace("\\", "\\\\")
            .replace("\n", "\\n")
            .replace(",", "\\,")
            .replace(";", "\\;")
        )

    @staticmethod
    def _format_date(value) -> str:
        return value.strftime("%Y%m%d")

    @staticmethod
    def _format_timestamp(value) -> str:
        return value.strftime("%Y%m%dT%H%M%SZ")

    @staticmethod
    def _user_can_see_all_calendar_events(user) -> bool:
        return bool(getattr(user, "is_superuser", False) or getattr(user, "role", "") in {"SUPER_ADMIN", "CALENDAR_ADMIN"})

    @classmethod
    def _events_for_user(cls, *, user):
        events = CalendarEvent.objects.select_related("process_type").filter(start_date__isnull=False)
        if cls._user_can_see_all_calendar_events(user):
            return events.order_by("start_date", "title")

        process_type_ids = list(user.assigned_process_types.values_list("id", flat=True))
        if not process_type_ids:
            return events.none()
        return events.filter(process_type_id__in=process_type_ids).order_by("start_date", "title")

    @classmethod
    def _event_lines(cls, event: CalendarEvent) -> list[str]:
        if not event.start_date:
            return []
        dtstart = event.start_date
        if event.end_date:
            # ICS all-day DTEND is exclusive.
            dtend_exclusive = event.end_date + timedelta(days=1)
        else:
            dtend_exclusive = event.start_date + timedelta(days=1)

        updated_at = event.updated_at.astimezone(dt_timezone.utc) if event.updated_at else timezone.now().astimezone(dt_timezone.utc)
        created_at = event.created_at.astimezone(dt_timezone.utc) if event.created_at else timezone.now().astimezone(dt_timezone.utc)

        return [
            "BEGIN:VEVENT",
            f"UID:event-{event.id}@budget-process-calendar.local",
            f"DTSTAMP:{cls._format_timestamp(updated_at)}",
            f"CREATED:{cls._format_timestamp(created_at)}",
            f"LAST-MODIFIED:{cls._format_timestamp(updated_at)}",
            f"DTSTART;VALUE=DATE:{cls._format_date(dtstart)}",
            f"DTEND;VALUE=DATE:{cls._format_date(dtend_exclusive)}",
            f"SUMMARY:{cls._escape(event.title)}",
            f"DESCRIPTION:{cls._escape(event.description)}",
            f"CATEGORIES:{cls._escape(event.process_type.name if event.process_type else '')}",
            f"STATUS:{event.status.upper()}",
            "TRANSP:OPAQUE",
            "END:VEVENT",
        ]

    @classmethod
    def generate_user_calendar_feed(cls, *, user) -> str:
        events = cls._events_for_user(user=user)
        lines = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//National Treasury//Budget Process Calendar//EN",
            "CALSCALE:GREGORIAN",
            f"X-WR-CALNAME:Budget Process Calendar - {cls._escape(user.email)}",
            "X-WR-TIMEZONE:Africa/Johannesburg",
        ]
        for event in events:
            event_lines = cls._event_lines(event)
            if event_lines:
                lines.extend(event_lines)
        lines.append("END:VCALENDAR")
        return "\r\n".join(lines) + "\r\n"

    @classmethod
    def generate_public_calendar_feed(cls) -> str:
        events = (
            CalendarEvent.objects.select_related("process_type")
            .filter(start_date__isnull=False)
            .order_by("start_date", "title")
        )
        lines = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//National Treasury//Budget Process Calendar//EN",
            "CALSCALE:GREGORIAN",
            "X-WR-CALNAME:National Budget Process Calendar",
            "X-WR-TIMEZONE:Africa/Johannesburg",
        ]
        for event in events:
            event_lines = cls._event_lines(event)
            if event_lines:
                lines.extend(event_lines)
        lines.append("END:VCALENDAR")
        return "\r\n".join(lines) + "\r\n"


ICSServiceInstance = ICSService()
