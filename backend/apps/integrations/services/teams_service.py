from __future__ import annotations

import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from apps.governance.models import ApprovalRequest
from apps.integrations.services.integration_service import IntegrationServiceInstance


class TeamsDeliveryError(ValueError):
    pass


class TeamsService:
    @staticmethod
    def _http_post(url: str, *, payload: dict) -> tuple[int, str]:
        body = json.dumps(payload).encode("utf-8")
        request = Request(
            url=url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "User-Agent": "budget-calendar-teams/1.0",
            },
            method="POST",
        )
        with urlopen(request, timeout=8) as response:
            response_body = response.read().decode("utf-8", errors="replace")
            return int(response.status), response_body

    @classmethod
    def send_message(cls, *, user, title: str, message: str, metadata: dict | None = None) -> dict:
        settings = IntegrationServiceInstance.get_or_create_settings(user)
        if not settings.teams_notifications_enabled:
            return {"delivered": False, "reason": "teams_notifications_disabled"}
        if not settings.teams_webhook_url:
            return {"delivered": False, "reason": "teams_webhook_missing"}

        payload = {
            "text": f"**{title}**\n{message}",
            "metadata": metadata or {},
        }
        try:
            status_code, response_body = cls._http_post(settings.teams_webhook_url, payload=payload)
        except HTTPError as error:
            raise TeamsDeliveryError(f"Teams webhook HTTP error {error.code}.") from error
        except URLError as error:
            raise TeamsDeliveryError(f"Teams webhook URL error: {error.reason}") from error
        except Exception as error:  # noqa: BLE001
            raise TeamsDeliveryError(str(error)) from error

        return {
            "delivered": 200 <= status_code < 300,
            "status_code": status_code,
            "response_body": response_body[:1000],
        }

    @classmethod
    def notify_event_created(cls, *, event):
        scheduled_for = event.start_date.isoformat() if event.start_date else "an unallocated schedule slot"
        message = (
            f'Event "{event.title}" was created for {scheduled_for}'
            f" ({event.process_type.name if event.process_type else 'Uncategorized'})."
        )
        return cls.send_message(
            user=event.created_by,
            title="Budget calendar event created",
            message=message,
            metadata={"event_id": event.id, "status": event.status},
        )

    @classmethod
    def notify_overdue_digest(cls, *, user, overdue_events: list, reference_date):
        if not overdue_events:
            return {"delivered": False, "reason": "no_overdue_events"}
        preview = ", ".join(event.title for event in overdue_events[:5])
        message = (
            f"{len(overdue_events)} overdue events as of {reference_date.isoformat()}."
            f" Sample: {preview}"
        )
        return cls.send_message(
            user=user,
            title="Overdue events reminder",
            message=message,
            metadata={"overdue_count": len(overdue_events)},
        )

    @classmethod
    def notify_approval_status(cls, *, approval_request: ApprovalRequest):
        if approval_request.status not in {"approved", "rejected", "cancelled"}:
            return {"delivered": False, "reason": "status_not_notifiable"}
        message = (
            f'Approval request #{approval_request.id} ({approval_request.approval_type})'
            f" is now {approval_request.status}."
        )
        return cls.send_message(
            user=approval_request.requested_by,
            title="Approval status update",
            message=message,
            metadata={"approval_request_id": approval_request.id, "status": approval_request.status},
        )


TeamsServiceInstance = TeamsService()
