from __future__ import annotations

from django.db.models.signals import post_save, pre_delete, pre_save
from django.dispatch import receiver

from apps.events.models import CalendarEvent
from apps.events.services.event_change_service import EventChangeServiceInstance
from apps.notifications.services.notification_service import NotificationServiceInstance


@receiver(pre_save, sender=CalendarEvent)
def on_calendar_event_pre_save(sender, instance: CalendarEvent, raw: bool, **kwargs):
    if raw or not instance.pk:
        return
    previous = (
        CalendarEvent.objects.filter(pk=instance.pk)
        .only(
            "id",
            "title",
            "description",
            "unallocated_window",
            "start_date",
            "end_date",
            "is_unallocated",
            "summary_item",
            "all_day",
            "financial_year_id",
            "process_type_id",
            "process_owner_id",
            "reminder_days",
            "reminder_priority",
            "status",
        )
        .first()
    )
    if previous:
        instance._event_history_previous_state = EventChangeServiceInstance.snapshot(previous)


@receiver(post_save, sender=CalendarEvent)
def on_calendar_event_post_save(sender, instance: CalendarEvent, created: bool, raw: bool, **kwargs):
    if raw:
        return
    actor = getattr(instance, "updated_by", None) or getattr(instance, "created_by", None)
    if created:
        EventChangeServiceInstance.log_created(event=instance, changed_by=actor)
        return

    previous_state = getattr(instance, "_event_history_previous_state", None)
    changes = EventChangeServiceInstance.log_updated(
        event=instance,
        previous_state=previous_state,
        changed_by=actor,
    )
    significant = EventChangeServiceInstance.significant_changes(changes)
    if significant:
        NotificationServiceInstance.trigger_event_change_notifications(
            event=instance,
            changes=significant,
            changed_by=actor,
        )


@receiver(pre_delete, sender=CalendarEvent)
def on_calendar_event_pre_delete(sender, instance: CalendarEvent, **kwargs):
    actor = getattr(instance, "_history_changed_by", None) or getattr(instance, "updated_by", None)
    EventChangeServiceInstance.log_deleted(event=instance, changed_by=actor)
