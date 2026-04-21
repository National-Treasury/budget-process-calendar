from __future__ import annotations

from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from apps.events.models import CalendarEvent
from apps.governance.models import ApprovalRequest
from apps.integrations.services.outlook_service import OutlookServiceInstance
from apps.integrations.services.teams_service import TeamsServiceInstance


@receiver(post_save, sender=CalendarEvent)
def on_calendar_event_saved(sender, instance: CalendarEvent, created: bool, raw: bool, **kwargs):
    if raw:
        return
    try:
        if created:
            OutlookServiceInstance.sync_event_created(event=instance, owner_user=instance.created_by)
            TeamsServiceInstance.notify_event_created(event=instance)
        else:
            OutlookServiceInstance.sync_event_updated(event=instance, owner_user=instance.created_by)
    except Exception:  # noqa: BLE001
        pass


@receiver(post_delete, sender=CalendarEvent)
def on_calendar_event_deleted(sender, instance: CalendarEvent, **kwargs):
    try:
        OutlookServiceInstance.sync_event_deleted(event=instance, owner_user=instance.created_by)
    except Exception:  # noqa: BLE001
        pass


@receiver(post_save, sender=ApprovalRequest)
def on_approval_request_saved(sender, instance: ApprovalRequest, created: bool, raw: bool, **kwargs):
    if raw or created:
        return
    if instance.status not in {"approved", "rejected", "cancelled"}:
        return
    try:
        TeamsServiceInstance.notify_approval_status(approval_request=instance)
    except Exception:  # noqa: BLE001
        pass
