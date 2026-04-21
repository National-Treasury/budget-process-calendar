from __future__ import annotations

import logging
from datetime import UTC, date, datetime, time, timedelta

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone

from apps.events.models import CalendarEvent
from apps.integrations.services.teams_service import TeamsServiceInstance
from apps.notifications.models import NotificationItem, NotificationPreferences
from apps.notifications.services.email_templates import EmailTemplateServiceInstance

logger = logging.getLogger(__name__)


class NotificationService:
    ACTIVE_STATUSES = {"draft", "active"}
    REMINDER_PRIORITY_STANDARD = "standard"
    REMINDER_PRIORITY_CRITICAL = "critical"
    STANDARD_DIGEST_WINDOWS = {
        "morning": 9,
        "afternoon": 14,
    }
    SMART_NOTIFICATION_WINDOW = timedelta(minutes=30)
    FIELD_LABELS = {
        "start_date": "start date",
        "end_date": "end date",
        "is_unallocated": "allocation status",
        "status": "status",
        "process_owner": "ownership",
        "process_type": "process type",
        "reminder_priority": "reminder priority",
    }

    @classmethod
    def _build_change_items(cls, changes: list) -> list[dict[str, str]]:
        items: list[dict[str, str]] = []
        for change in changes:
            field_name = str(getattr(change, "field_name", ""))
            if not field_name:
                continue
            items.append(
                {
                    "field_name": field_name,
                    "field_label": cls.FIELD_LABELS.get(field_name, field_name.replace("_", " ")),
                    "old_value": str(getattr(change, "old_value", "") or "n/a"),
                    "new_value": str(getattr(change, "new_value", "") or "n/a"),
                }
            )
        return items

    @staticmethod
    def _is_within_quiet_hours(*, now_time: time, quiet_start: time | None, quiet_end: time | None) -> bool:
        if not quiet_start or not quiet_end:
            return False

        if quiet_start == quiet_end:
            return True
        if quiet_start < quiet_end:
            return quiet_start <= now_time < quiet_end
        return now_time >= quiet_start or now_time < quiet_end

    @classmethod
    def _get_due_soon_events(cls, *, reference_date: date, reminder_days_default: int):
        window_end = reference_date + timedelta(days=max(reminder_days_default, 0))
        return list(
            CalendarEvent.objects.select_related("financial_year", "process_owner")
            .filter(status__in=cls.ACTIVE_STATUSES, start_date__gte=reference_date, start_date__lte=window_end)
            .order_by("start_date", "title")
        )

    @classmethod
    def _get_overdue_events(cls, *, reference_date: date):
        return list(
            CalendarEvent.objects.select_related("financial_year", "process_owner")
            .filter(status__in=cls.ACTIVE_STATUSES, start_date__lt=reference_date)
            .order_by("start_date", "title")
        )

    @staticmethod
    def _digest_label(preferences: NotificationPreferences) -> str:
        if preferences.digest_frequency == "weekly":
            return "Weekly"
        if preferences.digest_frequency == "daily":
            return "Daily"
        return "Realtime"

    @classmethod
    def _split_events_by_priority(cls, events: list[CalendarEvent]) -> tuple[list[CalendarEvent], list[CalendarEvent]]:
        critical_events: list[CalendarEvent] = []
        standard_events: list[CalendarEvent] = []
        for event in events:
            if event.reminder_priority == cls.REMINDER_PRIORITY_CRITICAL:
                critical_events.append(event)
            else:
                standard_events.append(event)
        return critical_events, standard_events

    @classmethod
    def _resolve_standard_digest_window(cls, now_time: time) -> str | None:
        morning_hour = int(getattr(settings, "STANDARD_DIGEST_MORNING_HOUR", cls.STANDARD_DIGEST_WINDOWS["morning"]))
        afternoon_hour = int(getattr(settings, "STANDARD_DIGEST_AFTERNOON_HOUR", cls.STANDARD_DIGEST_WINDOWS["afternoon"]))
        if now_time.hour == morning_hour:
            return "morning"
        if now_time.hour == afternoon_hour:
            return "afternoon"
        return None

    @staticmethod
    def _has_notification_item(*, user_id: int, grouped_key: str) -> bool:
        return NotificationItem.objects.filter(user_id=user_id, grouped_key=grouped_key).exists()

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

    @classmethod
    def dispatch_scheduled_notifications(cls, *, reference_date: date | None = None) -> dict:
        reference_date_explicit = reference_date is not None
        target_date = reference_date or date.today()
        now_time = timezone.localtime().time()
        standard_digest_window = cls._resolve_standard_digest_window(now_time)

        preferences_qs = NotificationPreferences.objects.select_related("user").all()
        users_processed = 0
        users_skipped_quiet_hours = 0
        emails_attempted = 0
        emails_sent = 0
        due_soon_total = 0
        overdue_total = 0
        critical_due_soon_total = 0
        critical_overdue_total = 0
        standard_due_soon_total = 0
        standard_overdue_total = 0
        critical_emails_sent = 0
        standard_digests_sent = 0
        standard_digests_deferred = 0

        for preferences in preferences_qs:
            users_processed += 1
            if cls._is_within_quiet_hours(
                now_time=now_time,
                quiet_start=preferences.quiet_hours_start,
                quiet_end=preferences.quiet_hours_end,
            ):
                users_skipped_quiet_hours += 1
                continue

            due_soon_events = cls._get_due_soon_events(
                reference_date=target_date,
                reminder_days_default=preferences.reminder_days_default,
            )
            overdue_events = cls._get_overdue_events(reference_date=target_date)

            if not preferences.notify_on_due_soon:
                due_soon_events = []
            if not preferences.notify_on_overdue:
                overdue_events = []

            due_soon_total += len(due_soon_events)
            overdue_total += len(overdue_events)

            critical_due_soon_events, standard_due_soon_events = cls._split_events_by_priority(due_soon_events)
            critical_overdue_events, standard_overdue_events = cls._split_events_by_priority(overdue_events)
            critical_due_soon_total += len(critical_due_soon_events)
            critical_overdue_total += len(critical_overdue_events)
            standard_due_soon_total += len(standard_due_soon_events)
            standard_overdue_total += len(standard_overdue_events)

            if preferences.email_enabled:
                # Critical reminders are sent immediately and per event.
                for reminder_kind, events in (
                    ("due_soon", critical_due_soon_events),
                    ("overdue", critical_overdue_events),
                ):
                    for event in events:
                        grouped_key = f"reminder:critical:{reminder_kind}:{event.id}:{target_date.isoformat()}"
                        if cls._has_notification_item(user_id=preferences.user_id, grouped_key=grouped_key):
                            continue
                        emails_attempted += 1
                        delivered = cls._send_templated_email(
                            recipient=preferences.user.email,
                            template_type="CRITICAL_REMINDER_ALERT",
                            context={
                                "event_title": event.title,
                                "event_start_date": event.start_date.isoformat() if event.start_date else "",
                                "process_owner_name": event.process_owner.name if event.process_owner else "",
                                "process_type_name": event.process_type.name if event.process_type else "",
                                "reminder_kind": reminder_kind,
                                "reference_date": target_date.isoformat(),
                                "dashboard_url": getattr(settings, "APP_DASHBOARD_URL", "http://localhost:5173/dashboard"),
                            },
                        )
                        if delivered:
                            emails_sent += 1
                            critical_emails_sent += 1
                        kind_label = "due soon" if reminder_kind == "due_soon" else "overdue"
                        cls._create_scheduler_notification_item(
                            user_id=preferences.user_id,
                            grouped_key=grouped_key,
                            title=f"Critical reminder: {event.title}",
                            message=f"{event.title} is {kind_label}.",
                            event=event,
                            metadata={
                                "priority": cls.REMINDER_PRIORITY_CRITICAL,
                                "reminder_kind": reminder_kind,
                                "reference_date": target_date.isoformat(),
                            },
                        )

                # Standard reminders are batched into digest windows.
                has_standard_events = bool(standard_due_soon_events or standard_overdue_events)
                should_send_standard_digest = reference_date_explicit or standard_digest_window is not None
                if has_standard_events and should_send_standard_digest:
                    window_label = standard_digest_window or "manual"
                    grouped_key = f"digest:standard:{target_date.isoformat()}:{window_label}"
                    if not cls._has_notification_item(user_id=preferences.user_id, grouped_key=grouped_key):
                        emails_attempted += 1
                        delivered = cls._send_templated_email(
                            recipient=preferences.user.email,
                            template_type="NOTIFICATION_DIGEST",
                            context={
                                "digest_label": f"Standard {window_label.title()} Digest" if window_label != "manual" else "Standard Digest",
                                "reference_date": target_date.isoformat(),
                                "due_soon_events": standard_due_soon_events,
                                "overdue_events": standard_overdue_events,
                                "dashboard_url": getattr(settings, "APP_DASHBOARD_URL", "http://localhost:5173/dashboard"),
                            },
                        )
                        if delivered:
                            emails_sent += 1
                            standard_digests_sent += 1
                        cls._create_scheduler_notification_item(
                            user_id=preferences.user_id,
                            grouped_key=grouped_key,
                            title=f"Standard reminder digest ({window_label})",
                            message=f"{len(standard_due_soon_events)} due soon, {len(standard_overdue_events)} overdue.",
                            metadata={
                                "priority": cls.REMINDER_PRIORITY_STANDARD,
                                "window_label": window_label,
                                "due_soon_count": len(standard_due_soon_events),
                                "overdue_count": len(standard_overdue_events),
                                "reference_date": target_date.isoformat(),
                            },
                        )
                elif has_standard_events:
                    standard_digests_deferred += 1

            if overdue_events:
                try:
                    TeamsServiceInstance.notify_overdue_digest(
                        user=preferences.user,
                        overdue_events=overdue_events,
                        reference_date=target_date,
                    )
                except Exception:  # noqa: BLE001
                    pass

        return {
            "run_at": datetime.now(UTC).isoformat(),
            "reference_date": target_date.isoformat(),
            "users_processed": users_processed,
            "users_skipped_quiet_hours": users_skipped_quiet_hours,
            "emails_attempted": emails_attempted,
            "emails_sent": emails_sent,
            "due_soon_total": due_soon_total,
            "overdue_total": overdue_total,
            "critical_due_soon_total": critical_due_soon_total,
            "critical_overdue_total": critical_overdue_total,
            "standard_due_soon_total": standard_due_soon_total,
            "standard_overdue_total": standard_overdue_total,
            "critical_emails_sent": critical_emails_sent,
            "standard_digests_sent": standard_digests_sent,
            "standard_digests_deferred": standard_digests_deferred,
            "standard_digest_window": standard_digest_window,
        }

    @staticmethod
    def list_in_app_notifications(*, user):
        return NotificationItem.objects.select_related("event").filter(user=user).order_by("-created_at", "-id")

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

    @classmethod
    def trigger_event_change_notifications(cls, *, event: CalendarEvent, changes: list, changed_by) -> dict:
        if not changes:
            return {"created": 0, "grouped": 0, "skipped": 0}

        changed_fields = [change.field_name for change in changes if change.field_name in cls.FIELD_LABELS]
        if not changed_fields:
            return {"created": 0, "grouped": 0, "skipped": 0}
        change_items = cls._build_change_items(changes)

        labels = [cls.FIELD_LABELS[field] for field in changed_fields]
        title = f"{event.title} updated"
        message = f"Significant update on {', '.join(labels)}."
        now = timezone.now()
        grouped_key = f"event:{event.id}:smart-change"

        recipient_ids = {event.created_by_id}
        if getattr(changed_by, "id", None):
            recipient_ids.add(changed_by.id)

        created_count = 0
        grouped_count = 0
        skipped_count = 0

        for user_id in recipient_ids:
            if not user_id:
                skipped_count += 1
                continue
            preferences = NotificationPreferences.objects.select_related("user").filter(user_id=user_id).first()
            if not preferences:
                preferences = NotificationPreferences.objects.create(user_id=user_id)
            if not preferences.in_app_enabled:
                skipped_count += 1
                continue
            user_email = preferences.user.email if preferences.user else ""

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
                "changed_fields": changed_fields,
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

            if preferences.email_enabled and preferences.notify_on_status_change and user_email:
                cls._send_templated_email(
                    recipient=user_email,
                    template_type="EVENT_CHANGE_ALERT",
                    context={
                        "event_title": event.title,
                        "changed_fields": changed_fields,
                        "change_items": change_items,
                        "changed_by_email": getattr(changed_by, "email", ""),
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
