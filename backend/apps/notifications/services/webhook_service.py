from __future__ import annotations

import hashlib
import hmac
import json
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.utils import timezone as django_timezone

from apps.notifications.models import WebhookSubscription


class WebhookValidationError(ValueError):
    pass


class WebhookService:
    SUPPORTED_EVENT_TYPES = {
        "event.created",
        "event.updated",
        "event.deleted",
        "event.moved",
        "event.inline_updated",
        "event.duplicated",
        "notification.dispatched",
        "webhook.test",
    }

    @classmethod
    def validate_event_types(cls, event_types: list[str]):
        unknown = [event_type for event_type in event_types if event_type not in cls.SUPPORTED_EVENT_TYPES]
        if unknown:
            raise WebhookValidationError(f"Unsupported webhook event type(s): {', '.join(sorted(set(unknown)))}")

    @staticmethod
    def _http_post(url: str, *, body: bytes, headers: dict[str, str]) -> tuple[int, str]:
        request = Request(url=url, data=body, headers=headers, method="POST")
        with urlopen(request, timeout=8) as response:
            payload = response.read().decode("utf-8", errors="replace")
            return int(response.status), payload

    @classmethod
    def _build_headers(cls, *, webhook: WebhookSubscription, body: bytes) -> dict[str, str]:
        headers = {
            "Content-Type": "application/json",
            "User-Agent": "budget-calendar-webhook/1.0",
        }
        if webhook.secret:
            signature = hmac.new(webhook.secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
            headers["X-Budget-Signature"] = f"sha256={signature}"
        return headers

    @classmethod
    def _deliver(cls, *, webhook: WebhookSubscription, event_type: str, payload: dict) -> dict:
        envelope = {
            "event": event_type,
            "sent_at": datetime.now(timezone.utc).isoformat(),
            "payload": payload,
        }
        body = json.dumps(envelope).encode("utf-8")
        headers = cls._build_headers(webhook=webhook, body=body)

        delivered = False
        status_code = None
        error_message = ""
        response_body = ""

        try:
            status_code, response_body = cls._http_post(webhook.target_url, body=body, headers=headers)
            delivered = 200 <= status_code < 300
            if not delivered:
                error_message = f"Remote endpoint returned status {status_code}."
        except HTTPError as error:
            status_code = error.code
            response_body = error.read().decode("utf-8", errors="replace")
            error_message = f"HTTP error: {error.code}"
        except URLError as error:
            error_message = f"URL error: {error.reason}"
        except Exception as error:  # noqa: BLE001
            error_message = str(error)

        webhook.last_delivery_at = django_timezone.now()
        webhook.last_status_code = status_code
        webhook.last_error = error_message[:1000]
        webhook.save(update_fields=["last_delivery_at", "last_status_code", "last_error", "updated_at"])

        return {
            "webhook_id": webhook.id,
            "event_type": event_type,
            "delivered": delivered,
            "status_code": status_code,
            "response_body": response_body[:2000],
            "error": error_message,
        }

    @classmethod
    def trigger_event(cls, *, event_type: str, payload: dict) -> dict:
        cls.validate_event_types([event_type])

        subscriptions = WebhookSubscription.objects.filter(is_active=True).order_by("-created_at")
        deliveries = []
        for webhook in subscriptions:
            if event_type not in webhook.event_types:
                continue
            deliveries.append(cls._deliver(webhook=webhook, event_type=event_type, payload=payload))

        return {
            "event_type": event_type,
            "triggered_count": len(deliveries),
            "deliveries": deliveries,
        }

    @classmethod
    def test_webhook(cls, *, webhook: WebhookSubscription, payload: dict | None = None, event_type: str | None = None) -> dict:
        event = event_type.strip() if event_type and event_type.strip() else "webhook.test"
        cls.validate_event_types([event])
        result = cls._deliver(webhook=webhook, event_type=event, payload=payload or {"probe": "ok"})
        webhook.last_tested_at = django_timezone.now()
        webhook.save(update_fields=["last_tested_at", "updated_at"])
        return result


WebhookServiceInstance = WebhookService()
