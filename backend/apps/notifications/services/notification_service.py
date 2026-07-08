from __future__ import annotations

import logging
from datetime import UTC, date, datetime, timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone

from apps.common.permissions import get_assigned_process_type_ids
from apps.calendar_master.models import FinancialYear, ProcessOwner, ProcessType
from apps.events.models import CalendarEvent
from apps.notifications.models import NotificationItem, NotificationPreferences
from apps.notifications.services.email_templates import EmailTemplateServiceInstance

logger = logging.getLogger(__name__)


class NotificationService:
    ACTIVE_STATUSES = {"draft", "active"}
    SMART_NOTIFICATION_WINDOW = timedelta(minutes=30)
    FIELD_LABELS = {
        "start_date": "Start date",
        "end_date": "End date",
        "is_unallocated": "Allocation status",
        "status": "Status",
        "process_owner": "Process owner",
        "process_type": "Process type",
    }

    @classmethod
    def _resolve_related_value(cls, event: CalendarEvent, field_name: str, value: str) -> str:
        if not value:
            return "n/a"
        normalized = str(value).strip()
        if not normalized:
            return "n/a"

        if field_name == "process_type":
            try:
                process_type_id = int(normalized)
            except ValueError:
                return normalized
            if event.process_type_id == process_type_id and getattr(event, "process_type", None):
                return str(event.process_type)
            return str(ProcessType.objects.filter(id=process_type_id).first() or normalized)

        if field_name == "process_owner":
            try:
                process_owner_id = int(normalized)
            except ValueError:
                return normalized
            if event.process_owner_id == process_owner_id and getattr(event, "process_owner", None):
                return str(event.process_owner)
            return str(ProcessOwner.objects.filter(id=process_owner_id).first() or normalized)

        if field_name == "financial_year":
            try:
                financial_year_id = int(normalized)
            except ValueError:
                return normalized
            if event.financial_year_id == financial_year_id and getattr(event, "financial_year", None):
                return str(event.financial_year)
            return str(FinancialYear.objects.filter(id=financial_year_id).first() or normalized)

        return normalized

    @classmethod
    def _build_change_items(cls, event: CalendarEvent, changes: list) -> list[dict[str, str]]:
        items: list[dict[str, str]] = []
        for change in changes:
            field_name = str(getattr(change, "field_name", ""))
            if not field_name:
                continue
            items.append(
                {
                    "field_name": field_name,
                    "field_label": cls.FIELD_LABELS.get(field_name, field_name.replace("_", " ")),
                    "old_value": cls._resolve_related_value(event, field_name, getattr(change, "old_value", "")),
                    "new_value": cls._resolve_related_value(event, field_name, getattr(change, "new_value", "")),
                }
            )
        return items

    @classmethod
    def _get_due_soon_events(cls, *, reference_date: date, reminder_days: int):
        events = (
            CalendarEvent.objects.select_related("financial_year", "process_owner")
            .filter(status__in=cls.ACTIVE_STATUSES, start_date__gte=reference_date)
            .order_by("start_date", "title")
        )
        return list(
            event
            for event in events
            if event.start_date - timedelta(days=max(reminder_days, 0)) == reference_date
        )

    @staticmethod
    def _has_notification_item(*, user_id: int, grouped_key: str) -> bool:
        return NotificationItem.objects.filter(user_id=user_id, grouped_key=grouped_key).exists()

    @staticmethod
    def _event_is_relevant_to_user(*, event: CalendarEvent, user) -> bool:
        if getattr(user, "is_superuser", False) or getattr(user, "role", "") in {"SUPER_ADMIN", "CALENDAR_ADMIN"}:
            return True
        assigned_process_type_ids = get_assigned_process_type_ids(user)
        return bool(event.process_type_id and event.process_type_id in assigned_process_type_ids)

    @staticmethod
    def _create_scheduler_notification_item(
        *,
        user_id: int,
        grouped_key: str,
        title: str,
        message: str,
        event: CalendarEvent | None = None,
        metadata: dict | None = None,
    ) -> NotificationItem:
        return NotificationItem.objects.create(
            user_id=user_id,
            event=event,
            notification_type="scheduler_digest",
            title=title,
            message=message,
            grouped_key=grouped_key,
            metadata=metadata or {},
        )

    @staticmethod
    def _send_email(*, recipient: str, subject: str, text: str, html: str | None = None) -> bool:
        if not getattr(settings, "EMAIL_NOTIFICATIONS_ENABLED", True):
            return False
        forced_recipient = (getattr(settings, "EMAIL_FORCE_RECIPIENT", "") or "").strip()
        target_recipient = forced_recipient or recipient
        from_email = getattr(settings, "DEFAULT_FROM_EMAIL", "no-reply@budget-calendar.local")
        email = EmailMultiAlternatives(
            subject=subject,
            body=text,
            from_email=from_email,
            to=[target_recipient],
        )
        if html:
            email.attach_alternative(html, "text/html")
        try:
            delivered = email.send(fail_silently=False)
            return bool(delivered)
        except Exception:  # noqa: BLE001
            logger.exception("Failed to send notification email to recipient '%s'", target_recipient)
            return False

    @classmethod
    def _send_templated_email(cls, *, recipient: str, template_type: str, context: dict) -> bool:
        rendered = EmailTemplateServiceInstance.render(template_type=template_type, context=context)
        return cls._send_email(
            recipient=recipient,
            subject=rendered.subject,
            text=rendered.text,
            html=rendered.html,
        )

    @staticmethod
    def get_or_create_preferences(*, user) -> NotificationPreferences:
        preferences, created = NotificationPreferences.objects.get_or_create(user=user)
        if created:
            active_process_types = ProcessType.objects.filter(is_active=True).order_by("name")
            if getattr(user, "is_superuser", False) or getattr(user, "role", "") in {"SUPER_ADMIN", "CALENDAR_ADMIN"}:
                preferences.process_types.set(active_process_types)
            else:
                assigned_process_type_ids = get_assigned_process_type_ids(user)
                preferences.process_types.set(active_process_types.filter(id__in=assigned_process_type_ids))
        return preferences

    @staticmethod
    def _event_matches_preference_process_types(*, event: CalendarEvent, preferences: NotificationPreferences) -> bool:
        if not event.process_type_id:
            return False
        return preferences.process_types.filter(id=event.process_type_id).exists()

    @staticmethod
    def _is_super_admin_user(user) -> bool:
        return bool(user and getattr(user, "is_active", False) and (getattr(user, "is_superuser", False) or getattr(user, "role", "") == "SUPER_ADMIN"))

    @classmethod
    def ensure_process_types_enabled_for_user(cls, *, user, process_type_ids: list[int] | set[int]) -> None:
        normalized_ids = {int(process_type_id) for process_type_id in process_type_ids if process_type_id}
        if not normalized_ids:
            return
        preferences = cls.get_or_create_preferences(user=user)
        existing_ids = set(preferences.process_types.values_list("id", flat=True))
        missing_ids = normalized_ids - existing_ids
        if missing_ids:
            preferences.process_types.add(*ProcessType.objects.filter(id__in=missing_ids))

    @staticmethod
    def _is_within_quiet_hours(*, preferences: NotificationPreferences, current_time) -> bool:
        if not preferences.quiet_hours_start or not preferences.quiet_hours_end:
            return False

        current_clock = current_time.timetz().replace(tzinfo=None)
        start = preferences.quiet_hours_start
        end = preferences.quiet_hours_end

        if start == end:
            return True
        if start < end:
            return start <= current_clock < end
        return current_clock >= start or current_clock < end

    @classmethod
    def dispatch_scheduled_notifications(cls, *, reference_date: date | None = None) -> dict:
        target_date = reference_date or date.today()

        User = get_user_model()
        users_qs = (
            User.objects.filter(is_active=True)
            .exclude(email="")
            .prefetch_related("assigned_process_types", "responsible_process_owners__process_types")
            .order_by("id")
        )
        users_processed = 0
        emails_attempted = 0
        emails_sent = 0
        due_soon_total = 0
        today_processes_total = 0
        upcoming_processes_total = 0
        digests_sent = 0

        for user in users_qs:
            users_processed += 1
            preferences = cls.get_or_create_preferences(user=user)
            if not preferences.notify_on_due_soon:
                continue

            user_due_soon_events = cls._get_due_soon_events(
                reference_date=target_date,
                reminder_days=preferences.reminder_days_default,
            )
            due_soon_events = [
                event
                for event in user_due_soon_events
                if cls._event_is_relevant_to_user(event=event, user=user)
                and cls._event_matches_preference_process_types(event=event, preferences=preferences)
            ]

            due_soon_total += len(due_soon_events)
            today_processes = [event for event in due_soon_events if preferences.reminder_days_default == 0]
            upcoming_processes = [event for event in due_soon_events if preferences.reminder_days_default > 0]
            today_processes_total += len(today_processes)
            upcoming_processes_total += len(upcoming_processes)

            if due_soon_events:
                grouped_key = f"digest:reminder-days:{target_date.isoformat()}"
                if not cls._has_notification_item(user_id=user.id, grouped_key=grouped_key):
                    can_send_now = not cls._is_within_quiet_hours(
                        preferences=preferences,
                        current_time=timezone.localtime(),
                    )

                    if preferences.email_enabled and can_send_now:
                        emails_attempted += 1
                        delivered = cls._send_templated_email(
                            recipient=user.email,
                            template_type="NOTIFICATION_DIGEST",
                            context={
                                "digest_label": "Reminder Digest",
                                "reference_date": target_date.isoformat(),
                                "today_events": today_processes,
                                "upcoming_events": upcoming_processes,
                                "dashboard_url": getattr(settings, "APP_DASHBOARD_URL", "http://localhost:5173/dashboard"),
                            },
                        )
                        if delivered:
                            emails_sent += 1
                            digests_sent += 1

                    if preferences.in_app_enabled:
                        cls._create_scheduler_notification_item(
                            user_id=user.id,
                            grouped_key=grouped_key,
                            title="Reminder digest",
                            message=f"{len(today_processes)} today's processes, {len(upcoming_processes)} upcoming processes.",
                            metadata={
                                "today_process_count": len(today_processes),
                                "upcoming_process_count": len(upcoming_processes),
                                "event_ids": [event.id for event in due_soon_events],
                                "reference_date": target_date.isoformat(),
                            },
                        )

        return {
            "run_at": datetime.now(UTC).isoformat(),
            "reference_date": target_date.isoformat(),
            "users_processed": users_processed,
            "emails_attempted": emails_attempted,
            "emails_sent": emails_sent,
            "due_soon_total": due_soon_total,
            "today_processes_total": today_processes_total,
            "upcoming_processes_total": upcoming_processes_total,
            "digests_sent": digests_sent,
        }

    @staticmethod
    def list_in_app_notifications(*, user):
        return NotificationItem.objects.select_related("event").filter(user=user).order_by("-created_at", "-id")

    @staticmethod
    def count_unread_in_app_notifications(*, user) -> int:
        return NotificationItem.objects.filter(user=user, is_read=False).count()

    @staticmethod
    def mark_notification_read(*, user, notification_id: int):
        notification = (
            NotificationItem.objects.filter(id=notification_id, user=user)
            .select_related("event")
            .first()
        )
        if not notification:
            return None
        if not notification.is_read:
            notification.is_read = True
            notification.save(update_fields=["is_read", "updated_at"])
        return notification

    @staticmethod
    def mark_all_notifications_read(*, user) -> int:
        return NotificationItem.objects.filter(user=user, is_read=False).update(is_read=True, updated_at=timezone.now())

    @staticmethod
    def delete_notification(*, user, notification_id: int) -> bool:
        deleted_count, _ = NotificationItem.objects.filter(id=notification_id, user=user).delete()
        return bool(deleted_count)

    @classmethod
    def trigger_event_change_notifications(cls, *, event: CalendarEvent, changes: list, changed_by) -> dict:
        if not changes:
            return {"created": 0, "grouped": 0, "skipped": 0}

        changed_field_names = [change.field_name for change in changes if change.field_name in cls.FIELD_LABELS]
        if not changed_field_names:
            return {"created": 0, "grouped": 0, "skipped": 0}
        change_items = cls._build_change_items(event, changes)

        labels = [cls.FIELD_LABELS[field] for field in changed_field_names]
        title = f"{event.title} updated"
        message = f"Significant update on {', '.join(labels)}."
        now = timezone.now()
        grouped_key = f"event:{event.id}:smart-change"

        User = get_user_model()
        recipient_ids: set[int] = set()
        creator = getattr(event, "created_by", None)
        if not creator and getattr(event, "created_by_id", None):
            creator = User.objects.filter(id=event.created_by_id, is_active=True).first()
        if cls._is_super_admin_user(creator):
            recipient_ids.add(creator.id)

        if cls._is_super_admin_user(changed_by):
            recipient_ids.add(changed_by.id)

        if event.process_type_id:
            directly_assigned_users = User.objects.filter(
                assigned_process_types=event.process_type_id,
                is_active=True,
            ).values_list("id", flat=True)
            recipient_ids.update(directly_assigned_users)

            owner_users = User.objects.filter(
                responsible_process_owners__process_types=event.process_type_id,
                responsible_process_owners__is_active=True,
                is_active=True,
            ).values_list("id", flat=True)
            recipient_ids.update(owner_users)

            process_admins = User.objects.filter(role="PROCESS_ADMIN", is_active=True).prefetch_related(
                "assigned_process_types",
                "responsible_process_owners__process_types",
            )
            for process_admin in process_admins:
                if event.process_type_id in get_assigned_process_type_ids(process_admin):
                    recipient_ids.add(process_admin.id)

        created_count = 0
        grouped_count = 0
        skipped_count = 0
        forced_recipient = (getattr(settings, "EMAIL_FORCE_RECIPIENT", "") or "").strip()
        emailed_recipients: set[str] = set()

        for user_id in recipient_ids:
            if not user_id:
                skipped_count += 1
                continue
            user = User.objects.filter(id=user_id, is_active=True).first()
            if not user:
                skipped_count += 1
                continue
            preferences = cls.get_or_create_preferences(user=user)
            if not cls._event_matches_preference_process_types(event=event, preferences=preferences):
                skipped_count += 1
                continue

            user_email = user.email or ""

            existing = (
                NotificationItem.objects.filter(
                    user_id=user_id,
                    grouped_key=grouped_key,
                    is_read=False,
                    created_at__gte=now - cls.SMART_NOTIFICATION_WINDOW,
                )
                .order_by("-created_at", "-id")
                .first()
            )
            metadata = {
                "event_id": event.id,
                "changed_fields": labels,
                "changed_field_names": changed_field_names,
                "change_items": change_items,
                "changed_by_user_id": getattr(changed_by, "id", None),
            }
            if existing:
                existing.batch_count += 1
                existing.message = message
                existing.metadata = metadata
                existing.save(update_fields=["batch_count", "message", "metadata", "updated_at"])
                grouped_count += 1
                continue
            elif preferences.in_app_enabled:
                NotificationItem.objects.create(
                    user_id=user_id,
                    event=event,
                    notification_type="event_change",
                    title=title,
                    message=message,
                    grouped_key=grouped_key,
                    metadata=metadata,
                )
                created_count += 1

            if user_email and preferences.email_enabled and not cls._is_within_quiet_hours(
                preferences=preferences,
                current_time=timezone.localtime(),
            ):
                effective_recipient = forced_recipient or user_email
                normalized_recipient = effective_recipient.strip().lower()
                if not normalized_recipient or normalized_recipient in emailed_recipients:
                    continue
                emailed_recipients.add(normalized_recipient)
                cls._send_templated_email(
                    recipient=user_email,
                    template_type="EVENT_CHANGE_ALERT",
                    context={
                        "event_title": event.title,
                        "changed_fields": labels,
                        "change_items": change_items,
                        "changed_by_email": getattr(changed_by, "email", ""),
                        "include_changed_by": getattr(user, "role", "") != "VIEWER",
                        "dashboard_url": getattr(settings, "APP_DASHBOARD_URL", "http://localhost:5173/dashboard"),
                    },
                )

        return {"created": created_count, "grouped": grouped_count, "skipped": skipped_count}

    @classmethod
    def notify_approval_status_update(cls, *, approval_request) -> bool:
        if not getattr(approval_request, "requested_by", None) or not approval_request.requested_by.email:
            return False
        related_label = ""
        if approval_request.related_event:
            related_label = approval_request.related_event.title
        elif approval_request.related_financial_year:
            related_label = approval_request.related_financial_year.name

        return cls._send_templated_email(
            recipient=approval_request.requested_by.email,
            template_type="APPROVAL_STATUS_UPDATE",
            context={
                "request_id": approval_request.id,
                "status": approval_request.status,
                "approval_type": approval_request.approval_type,
                "related_label": related_label,
                "decision_notes": approval_request.decision_notes or "",
                "approvals_url": getattr(settings, "APP_APPROVALS_URL", "http://localhost:5173/approvals"),
            },
        )

    @classmethod
    def notify_integration_status(cls, *, user, provider: str, action: str, message: str, account_email: str = "") -> bool:
        if not getattr(user, "email", ""):
            return False
        return cls._send_templated_email(
            recipient=user.email,
            template_type="INTEGRATION_STATUS_ALERT",
            context={
                "provider": provider,
                "action": action,
                "message": message,
                "account_email": account_email,
                "integrations_url": getattr(settings, "APP_INTEGRATIONS_URL", "http://localhost:5173/settings/integrations"),
            },
        )


NotificationServiceInstance = NotificationService()
