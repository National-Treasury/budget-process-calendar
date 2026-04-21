from __future__ import annotations

from datetime import timedelta

from django.db import transaction

from apps.audits.services import create_audit_log
from apps.calendar_master.models import FinancialYear
from apps.events.models import CalendarEvent
from apps.events.services.workflow_service import WorkflowService, WorkflowValidationError
from apps.notifications.services.webhook_service import WebhookServiceInstance
from apps.templates.models import EventTemplate


class TemplateValidationError(ValueError):
    pass


class TemplateService:
    @staticmethod
    def _build_event_payload(
        *,
        template: EventTemplate,
        financial_year: FinancialYear,
        anchor_date,
        iteration_index: int,
        overrides: dict | None = None,
    ) -> dict:
        override_values = overrides or {}
        start_date = anchor_date + timedelta(days=template.relative_start_offset_days + iteration_index)
        end_date = anchor_date + timedelta(days=template.relative_end_offset_days + iteration_index)

        if end_date < start_date:
            raise TemplateValidationError("Template offsets generate an invalid date range.")
        if not template.default_process_type:
            raise TemplateValidationError("Template default process type is required.")
        if not template.default_process_owner:
            raise TemplateValidationError("Template default process owner is required.")

        title = override_values.get("title") or template.title_template
        process_owner_id = override_values.get("process_owner") or template.default_process_owner_id
        reminder_days = override_values.get("reminder_days", template.default_reminder_days)
        status = override_values.get("status", template.default_status)

        return {
            "title": title,
            "description": template.description,
            "start_date": start_date,
            "end_date": end_date,
            "all_day": True,
            "financial_year_id": financial_year.id,
            "process_type_id": template.default_process_type_id,
            "process_owner_id": process_owner_id,
            "reminder_days": reminder_days,
            "status": status,
        }

    @staticmethod
    def _detect_conflict(payload: dict) -> bool:
        return CalendarEvent.objects.filter(
            financial_year_id=payload["financial_year_id"],
            title=payload["title"],
            start_date=payload["start_date"],
            process_type_id=payload["process_type_id"],
            process_owner_id=payload["process_owner_id"],
        ).exists()

    @classmethod
    def preview_template_application(
        cls,
        *,
        template: EventTemplate,
        anchor_date,
        financial_year: FinancialYear,
        overrides: dict | None = None,
        count: int = 1,
    ) -> dict:
        items = []
        conflicts = 0
        for index in range(count):
            payload = cls._build_event_payload(
                template=template,
                financial_year=financial_year,
                anchor_date=anchor_date,
                iteration_index=index,
                overrides=overrides,
            )
            is_conflict = cls._detect_conflict(payload)
            if is_conflict:
                conflicts += 1
            items.append(
                {
                    "index": index + 1,
                    "title": payload["title"],
                    "start_date": payload["start_date"].isoformat(),
                    "end_date": payload["end_date"].isoformat() if payload["end_date"] else None,
                    "process_type_id": payload["process_type_id"],
                    "process_owner_id": payload["process_owner_id"],
                    "reminder_days": payload["reminder_days"],
                    "status": payload["status"],
                    "conflict": is_conflict,
                }
            )

        return {
            "summary": {
                "total_requested": count,
                "total_conflicts": conflicts,
                "total_creatable": count - conflicts,
            },
            "items": items,
        }

    @classmethod
    @transaction.atomic
    def apply_template(
        cls,
        *,
        template: EventTemplate,
        anchor_date,
        financial_year: FinancialYear,
        overrides: dict | None,
        count: int,
        user,
    ) -> dict:
        if not template.is_active:
            raise TemplateValidationError("Inactive templates cannot be applied.")
        try:
            WorkflowService.validate_financial_year_writable(financial_year)
        except WorkflowValidationError as error:
            raise TemplateValidationError(str(error)) from error

        preview = cls.preview_template_application(
            template=template,
            anchor_date=anchor_date,
            financial_year=financial_year,
            overrides=overrides,
            count=count,
        )

        created_items = []
        skipped_items = []
        for preview_item in preview["items"]:
            payload = cls._build_event_payload(
                template=template,
                financial_year=financial_year,
                anchor_date=anchor_date,
                iteration_index=preview_item["index"] - 1,
                overrides=overrides,
            )

            if preview_item["conflict"]:
                skipped_items.append({"index": preview_item["index"], "reason": "conflict"})
                continue

            event = CalendarEvent.objects.create(
                title=payload["title"],
                description=payload["description"],
                start_date=payload["start_date"],
                end_date=payload["end_date"],
                all_day=payload["all_day"],
                financial_year_id=payload["financial_year_id"],
                process_type_id=payload["process_type_id"],
                process_owner_id=payload["process_owner_id"],
                reminder_days=payload["reminder_days"],
                status=payload["status"],
                created_by=user,
                updated_by=user,
            )
            create_audit_log(
                user,
                "CREATE",
                event,
                metadata={"mode": "template_apply", "template_id": template.id, "template_name": template.name},
            )
            try:
                WebhookServiceInstance.trigger_event(
                    event_type="event.created",
                    payload={
                        "event_id": event.id,
                        "title": event.title,
                        "status": event.status,
                        "start_date": event.start_date.isoformat(),
                        "end_date": event.end_date.isoformat() if event.end_date else None,
                    },
                )
            except Exception:  # noqa: BLE001
                pass
            created_items.append(
                {
                    "event_id": event.id,
                    "title": event.title,
                    "start_date": event.start_date.isoformat(),
                    "end_date": event.end_date.isoformat() if event.end_date else None,
                }
            )

        create_audit_log(
            user,
            "UPDATE",
            template,
            metadata={
                "mode": "template_apply_summary",
                "financial_year_id": financial_year.id,
                "count_requested": count,
                "count_created": len(created_items),
                "count_skipped": len(skipped_items),
            },
        )
        return {
            "summary": {
                "template_id": template.id,
                "financial_year_id": financial_year.id,
                "count_requested": count,
                "count_created": len(created_items),
                "count_skipped": len(skipped_items),
            },
            "created": created_items,
            "skipped": skipped_items,
            "preview": preview,
        }


TemplateServiceInstance = TemplateService()
