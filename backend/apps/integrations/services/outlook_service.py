from __future__ import annotations

import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.contrib.auth import get_user_model
from django.utils import timezone

from apps.common.permissions import get_assigned_process_type_ids
from apps.events.models import CalendarEvent
from apps.integrations.models import IntegrationSettings, OutlookEventMapping
from apps.integrations.services.integration_service import IntegrationServiceInstance


class OutlookSyncError(ValueError):
    pass


class OutlookService:
    @staticmethod
    def _graph_sync_enabled() -> bool:
        return os.getenv("MICROSOFT_GRAPH_SYNC_ENABLED", "false").lower() == "true"

    @staticmethod
    def _graph_events_url() -> str:
        return os.getenv("MICROSOFT_GRAPH_EVENTS_URL", "https://graph.microsoft.com/v1.0/me/events").strip()

    @staticmethod
    def _http_request(*, url: str, method: str, access_token: str, payload: dict | None = None):
        body = json.dumps(payload or {}).encode("utf-8") if payload is not None else None
        request = Request(
            url=url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {access_token}",
                "User-Agent": "budget-calendar-outlook-sync/1.0",
            },
            method=method,
        )
        with urlopen(request, timeout=10) as response:
            raw_body = response.read().decode("utf-8", errors="replace")
            return int(response.status), json.loads(raw_body) if raw_body else {}

    @staticmethod
    def _user_can_see_all_calendar_events(user) -> bool:
        return bool(getattr(user, "is_superuser", False) or getattr(user, "role", "") in {"SUPER_ADMIN", "CALENDAR_ADMIN"})

    @classmethod
    def _events_for_user(cls, *, user):
        events = CalendarEvent.objects.select_related("process_type").filter(start_date__isnull=False)
        if cls._user_can_see_all_calendar_events(user):
            return events.order_by("start_date", "title")

        process_type_ids = sorted(get_assigned_process_type_ids(user))
        if not process_type_ids:
            return events.none()
        return events.filter(process_type_id__in=process_type_ids).order_by("start_date", "title")

    @classmethod
    def _relevant_connected_settings(cls, *, event: CalendarEvent):
        User = get_user_model()
        users = User.objects.filter(
            is_active=True,
            integration_settings__microsoft_connected=True,
        ).select_related("integration_settings").prefetch_related(
            "assigned_process_types",
            "responsible_process_owners__process_types",
        )

        admin_users = users.filter(role__in=["SUPER_ADMIN", "CALENDAR_ADMIN"])
        if event.process_type_id:
            scoped_user_ids = [
                user.id
                for user in users
                if event.process_type_id in get_assigned_process_type_ids(user)
            ]
            users = (admin_users | users.filter(id__in=scoped_user_ids)).distinct()
        else:
            users = admin_users.distinct()

        return [user.integration_settings for user in users if getattr(user, "integration_settings", None)]

    @staticmethod
    def _event_payload(event: CalendarEvent) -> dict:
        if event.end_date:
            end_dt = event.end_date
        else:
            end_dt = event.start_date
        return {
            "subject": event.title,
            "body": {
                "contentType": "text",
                "content": event.description or "",
            },
            "start": {
                "dateTime": f"{event.start_date.isoformat()}T09:00:00",
                "timeZone": "Africa/Johannesburg",
            },
            "end": {
                "dateTime": f"{end_dt.isoformat()}T10:00:00",
                "timeZone": "Africa/Johannesburg",
            },
            "categories": [event.process_type.name] if event.process_type else [],
        }

    @classmethod
    def _upsert_mock_mapping(cls, *, event: CalendarEvent, settings: IntegrationSettings):
        mapping, _ = OutlookEventMapping.objects.update_or_create(
            integration_settings=settings,
            calendar_event=event,
            defaults={
                "external_event_id": f"mock-{event.id}",
                "last_synced_at": timezone.now(),
            },
        )
        return mapping

    @classmethod
    def _delete_mapping(cls, *, mapping: OutlookEventMapping) -> bool:
        settings = mapping.integration_settings
        access_token = IntegrationServiceInstance.ensure_active_access_token(settings)
        if cls._graph_sync_enabled() and access_token and not access_token.startswith("mock_access_"):
            target_url = f"{cls._graph_events_url().rstrip('/')}/{mapping.external_event_id}"
            try:
                cls._http_request(
                    url=target_url,
                    method="DELETE",
                    access_token=access_token,
                    payload=None,
                )
            except HTTPError as error:
                raise OutlookSyncError(f"Outlook delete sync failed with HTTP {error.code}.") from error
            except URLError as error:
                raise OutlookSyncError(f"Outlook delete sync URL error: {error.reason}") from error
            except Exception as error:  # noqa: BLE001
                raise OutlookSyncError(str(error)) from error

        mapping.delete()
        return True

    @classmethod
    def _remove_irrelevant_mappings(cls, *, event: CalendarEvent, relevant_setting_ids: set[int]) -> int:
        removed_count = 0
        stale_mappings = OutlookEventMapping.objects.select_related("integration_settings").filter(calendar_event=event)
        if relevant_setting_ids:
            stale_mappings = stale_mappings.exclude(integration_settings_id__in=relevant_setting_ids)
        for mapping in stale_mappings:
            cls._delete_mapping(mapping=mapping)
            removed_count += 1
        return removed_count

    @classmethod
    def _sync_event_for_settings(cls, *, event: CalendarEvent, settings: IntegrationSettings) -> dict:
        if not event.start_date:
            return {"synced": False, "reason": "event_unallocated"}
        if not settings.microsoft_connected:
            return {"synced": False, "reason": "microsoft_not_connected"}

        access_token = IntegrationServiceInstance.ensure_active_access_token(settings)
        mapping = OutlookEventMapping.objects.filter(
            integration_settings=settings,
            calendar_event=event,
        ).first()

        if not cls._graph_sync_enabled() or not access_token or access_token.startswith("mock_access_"):
            mapping = cls._upsert_mock_mapping(event=event, settings=settings)
            return {"synced": True, "external_event_id": mapping.external_event_id, "mode": "mock", "user_id": settings.user_id}

        payload = cls._event_payload(event)
        method = "PATCH" if mapping else "POST"
        url = f"{cls._graph_events_url().rstrip('/')}/{mapping.external_event_id}" if mapping else cls._graph_events_url()
        try:
            _, response_payload = cls._http_request(
                url=url,
                method=method,
                access_token=access_token,
                payload=payload,
            )
        except HTTPError as error:
            action = "update" if mapping else "create"
            raise OutlookSyncError(f"Outlook {action} sync failed with HTTP {error.code}.") from error
        except URLError as error:
            action = "update" if mapping else "create"
            raise OutlookSyncError(f"Outlook {action} sync URL error: {error.reason}") from error
        except Exception as error:  # noqa: BLE001
            raise OutlookSyncError(str(error)) from error

        external_event_id = mapping.external_event_id if mapping else response_payload.get("id", f"graph-{event.id}")
        mapping, _ = OutlookEventMapping.objects.update_or_create(
            integration_settings=settings,
            calendar_event=event,
            defaults={
                "external_event_id": external_event_id,
                "last_synced_at": timezone.now(),
            },
        )
        return {"synced": True, "external_event_id": mapping.external_event_id, "mode": "graph", "user_id": settings.user_id}

    @classmethod
    def sync_event_created(cls, *, event: CalendarEvent, owner_user=None) -> dict:
        return cls.sync_event_updated(event=event, owner_user=owner_user)

    @classmethod
    def sync_event_updated(cls, *, event: CalendarEvent, owner_user=None) -> dict:
        if not event.start_date:
            removed_count = cls._remove_irrelevant_mappings(event=event, relevant_setting_ids=set())
            return {"synced": False, "reason": "event_unallocated", "removed": removed_count}

        relevant_settings = cls._relevant_connected_settings(event=event)
        relevant_setting_ids = {settings.id for settings in relevant_settings}
        removed_count = cls._remove_irrelevant_mappings(event=event, relevant_setting_ids=relevant_setting_ids)
        results = [cls._sync_event_for_settings(event=event, settings=settings) for settings in relevant_settings]
        synced_count = sum(1 for result in results if result.get("synced"))
        return {"synced": bool(synced_count), "synced_count": synced_count, "removed": removed_count, "results": results}

    @classmethod
    def sync_user_calendar(cls, *, user) -> dict:
        settings = IntegrationServiceInstance.get_or_create_settings(user)
        if not settings.microsoft_connected:
            return {"synced": False, "reason": "microsoft_not_connected"}

        events = list(cls._events_for_user(user=user))
        event_ids = {event.id for event in events}
        stale_mappings = OutlookEventMapping.objects.select_related("integration_settings").filter(integration_settings=settings)
        if event_ids:
            stale_mappings = stale_mappings.exclude(calendar_event_id__in=event_ids)

        removed_count = 0
        for mapping in stale_mappings:
            cls._delete_mapping(mapping=mapping)
            removed_count += 1

        results = [cls._sync_event_for_settings(event=event, settings=settings) for event in events]
        synced_count = sum(1 for result in results if result.get("synced"))
        return {
            "synced": bool(synced_count),
            "synced_count": synced_count,
            "removed": removed_count,
            "event_count": len(events),
            "results": results,
        }

    @classmethod
    def sync_event_deleted(cls, *, event: CalendarEvent, owner_user=None) -> dict:
        mappings = OutlookEventMapping.objects.select_related("integration_settings").filter(
            calendar_event_id=event.id,
        )
        if not mappings.exists():
            return {"synced": False, "reason": "no_mapping_or_not_connected"}

        external_event_ids = []
        for mapping in mappings:
            external_event_ids.append(mapping.external_event_id)
            cls._delete_mapping(mapping=mapping)
        return {"synced": True, "deleted_count": len(external_event_ids), "external_event_ids": external_event_ids}


OutlookServiceInstance = OutlookService()
