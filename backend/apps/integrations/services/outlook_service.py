from __future__ import annotations

import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.utils import timezone

from apps.events.models import CalendarEvent
from apps.integrations.models import OutlookEventMapping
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
    def _owner_user(event: CalendarEvent, fallback_user=None):
        return fallback_user or event.created_by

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
    def _upsert_mock_mapping(cls, *, event: CalendarEvent, owner_user):
        settings = IntegrationServiceInstance.get_or_create_settings(owner_user)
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
    def sync_event_created(cls, *, event: CalendarEvent, owner_user=None) -> dict:
        if not event.start_date:
            return {"synced": False, "reason": "event_unallocated"}
        owner = cls._owner_user(event, owner_user)
        settings = IntegrationServiceInstance.get_or_create_settings(owner)
        if not settings.microsoft_connected:
            return {"synced": False, "reason": "microsoft_not_connected"}

        access_token = IntegrationServiceInstance.ensure_active_access_token(settings)
        if not cls._graph_sync_enabled() or not access_token or access_token.startswith("mock_access_"):
            mapping = cls._upsert_mock_mapping(event=event, owner_user=owner)
            return {"synced": True, "external_event_id": mapping.external_event_id, "mode": "mock"}

        payload = cls._event_payload(event)
        try:
            _, response_payload = cls._http_request(
                url=cls._graph_events_url(),
                method="POST",
                access_token=access_token,
                payload=payload,
            )
        except HTTPError as error:
            raise OutlookSyncError(f"Outlook create sync failed with HTTP {error.code}.") from error
        except URLError as error:
            raise OutlookSyncError(f"Outlook create sync URL error: {error.reason}") from error
        except Exception as error:  # noqa: BLE001
            raise OutlookSyncError(str(error)) from error

        external_event_id = response_payload.get("id", f"graph-{event.id}")
        mapping, _ = OutlookEventMapping.objects.update_or_create(
            integration_settings=settings,
            calendar_event=event,
            defaults={
                "external_event_id": external_event_id,
                "last_synced_at": timezone.now(),
            },
        )
        return {"synced": True, "external_event_id": mapping.external_event_id, "mode": "graph"}

    @classmethod
    def sync_event_updated(cls, *, event: CalendarEvent, owner_user=None) -> dict:
        if not event.start_date:
            return {"synced": False, "reason": "event_unallocated"}
        owner = cls._owner_user(event, owner_user)
        settings = IntegrationServiceInstance.get_or_create_settings(owner)
        if not settings.microsoft_connected:
            return {"synced": False, "reason": "microsoft_not_connected"}

        access_token = IntegrationServiceInstance.ensure_active_access_token(settings)
        mapping = OutlookEventMapping.objects.filter(
            integration_settings=settings,
            calendar_event=event,
        ).first()
        if not mapping:
            return cls.sync_event_created(event=event, owner_user=owner)

        if not cls._graph_sync_enabled() or not access_token or access_token.startswith("mock_access_"):
            mapping.last_synced_at = timezone.now()
            mapping.save(update_fields=["last_synced_at"])
            return {"synced": True, "external_event_id": mapping.external_event_id, "mode": "mock"}

        payload = cls._event_payload(event)
        target_url = f"{cls._graph_events_url().rstrip('/')}/{mapping.external_event_id}"
        try:
            cls._http_request(
                url=target_url,
                method="PATCH",
                access_token=access_token,
                payload=payload,
            )
        except HTTPError as error:
            raise OutlookSyncError(f"Outlook update sync failed with HTTP {error.code}.") from error
        except URLError as error:
            raise OutlookSyncError(f"Outlook update sync URL error: {error.reason}") from error
        except Exception as error:  # noqa: BLE001
            raise OutlookSyncError(str(error)) from error

        mapping.last_synced_at = timezone.now()
        mapping.save(update_fields=["last_synced_at"])
        return {"synced": True, "external_event_id": mapping.external_event_id, "mode": "graph"}

    @classmethod
    def sync_event_deleted(cls, *, event: CalendarEvent, owner_user=None) -> dict:
        owner = cls._owner_user(event, owner_user)
        settings = IntegrationServiceInstance.get_or_create_settings(owner)
        mapping = OutlookEventMapping.objects.filter(
            integration_settings=settings,
            calendar_event_id=event.id,
        ).first()
        if not settings.microsoft_connected or not mapping:
            return {"synced": False, "reason": "no_mapping_or_not_connected"}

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

        external_event_id = mapping.external_event_id
        mapping.delete()
        return {"synced": True, "external_event_id": external_event_id}


OutlookServiceInstance = OutlookService()
