from dataclasses import dataclass
from datetime import date

from django.db import transaction
from django.utils import timezone

from apps.audits.services import create_audit_log
from apps.calendar_master.models import FinancialYear
from apps.events.models import CalendarEvent, DuplicationJob
from apps.events.services.event_change_service import EventChangeServiceInstance


class DuplicationValidationError(ValueError):
    pass


@dataclass(frozen=True)
class PreviewRow:
    source_event_id: int
    title: str
    source_start_date: str
    mapped_start_date: str | None
    source_end_date: str | None
    mapped_end_date: str | None
    is_unallocated: bool
    unallocated_window: str
    process_owner_name: str
    process_type_name: str
    action: str
    conflict_reason: str | None = None


class YearDuplicationService:
    @staticmethod
    def _safe_replace_year(value: date, year: int) -> date:
        try:
            return value.replace(year=year)
        except ValueError:
            # Handles leap-day rollover (Feb 29 -> Feb 28)
            return value.replace(year=year, day=28)

    @classmethod
    def map_date(cls, *, source_date: date, source_year: FinancialYear, target_year: FinancialYear) -> date | None:
        year_delta = target_year.start_date.year - source_year.start_date.year
        mapped = cls._safe_replace_year(source_date, source_date.year + year_delta)

        if mapped < target_year.start_date:
            shifted = cls._safe_replace_year(source_date, source_date.year + year_delta + 1)
            if target_year.start_date <= shifted <= target_year.end_date:
                mapped = shifted
        elif mapped > target_year.end_date:
            shifted = cls._safe_replace_year(source_date, source_date.year + year_delta - 1)
            if target_year.start_date <= shifted <= target_year.end_date:
                mapped = shifted

        if target_year.start_date <= mapped <= target_year.end_date:
            return mapped
        return None

    @staticmethod
    def _validate_year_pair(source_year: FinancialYear, target_year: FinancialYear):
        if source_year.id == target_year.id:
            raise DuplicationValidationError("Source and target financial year cannot be the same.")
        if target_year.is_archived:
            raise DuplicationValidationError("Target financial year is archived and cannot receive duplicated events.")
        if target_year.is_locked:
            raise DuplicationValidationError("Target financial year is locked and cannot receive duplicated events.")

    @staticmethod
    def _has_conflict(
        *,
        target_year_id: int,
        title: str,
        start_date: date | None,
        process_type_id: int,
        process_owner_id: int,
    ) -> bool:
        queryset = CalendarEvent.objects.filter(
            financial_year_id=target_year_id,
            title=title,
            process_type_id=process_type_id,
            process_owner_id=process_owner_id,
        )
        if start_date is None:
            queryset = queryset.filter(start_date__isnull=True)
        else:
            queryset = queryset.filter(start_date=start_date)
        return queryset.exists()

    @classmethod
    def _build_preview(cls, *, source_year: FinancialYear, target_year: FinancialYear):
        source_events = list(
            CalendarEvent.objects.select_related("process_owner", "process_type")
            .filter(financial_year=source_year)
            .order_by("start_date", "title")
        )

        items: list[PreviewRow] = []
        total_conflicts = 0
        total_creatable = 0

        for event in source_events:
            action = "create"
            conflict_reason = None
            if not event.start_date:
                mapped_start = None
                mapped_end = None
            else:
                mapped_start = cls.map_date(source_date=event.start_date, source_year=source_year, target_year=target_year)
                mapped_end = (
                    cls.map_date(source_date=event.end_date, source_year=source_year, target_year=target_year)
                    if event.end_date
                    else None
                )

            if action != "conflict" and mapped_start is None:
                if event.is_unallocated:
                    mapped_end = None
                else:
                    action = "conflict"
                    conflict_reason = "Mapped start date falls outside the target financial year."
            elif action != "conflict" and cls._has_conflict(
                target_year_id=target_year.id,
                title=event.title,
                start_date=mapped_start,
                process_type_id=event.process_type_id,
                process_owner_id=event.process_owner_id,
            ):
                action = "conflict"
                conflict_reason = "An equivalent event already exists in the target financial year."

            if action == "conflict":
                total_conflicts += 1
            else:
                total_creatable += 1

            items.append(
                PreviewRow(
                    source_event_id=event.id,
                    title=event.title,
                    source_start_date=event.start_date.isoformat() if event.start_date else "",
                    mapped_start_date=mapped_start.isoformat() if mapped_start else None,
                    source_end_date=event.end_date.isoformat() if event.end_date else None,
                    mapped_end_date=mapped_end.isoformat() if mapped_end else None,
                    is_unallocated=event.is_unallocated,
                    unallocated_window=event.unallocated_window,
                    process_owner_name=event.process_owner.name,
                    process_type_name=event.process_type.name,
                    action=action,
                    conflict_reason=conflict_reason,
                )
            )

        summary = {
            "total_source_events": len(source_events),
            "total_creatable": total_creatable,
            "total_conflicts": total_conflicts,
        }
        return summary, [item.__dict__ for item in items]

    @classmethod
    def preview_duplication(cls, *, source_year_id: int, target_year_id: int, actor):
        try:
            source_year = FinancialYear.objects.get(id=source_year_id)
            target_year = FinancialYear.objects.get(id=target_year_id)
        except FinancialYear.DoesNotExist as error:
            raise DuplicationValidationError("Source or target financial year does not exist.") from error
        cls._validate_year_pair(source_year, target_year)

        summary, items = cls._build_preview(source_year=source_year, target_year=target_year)
        payload = {"summary": summary, "items": items}

        job = DuplicationJob.objects.create(
            source_financial_year=source_year,
            target_financial_year=target_year,
            initiated_by=actor,
            status="previewed",
            total_source_events=summary["total_source_events"],
            total_conflicts=summary["total_conflicts"],
            preview_payload=payload,
        )
        create_audit_log(actor, "CREATE", job, metadata={"mode": "duplication_preview", "summary": summary})
        return job

    @classmethod
    @transaction.atomic
    def execute_duplication(
        cls,
        *,
        source_year_id: int,
        target_year_id: int,
        actor,
        preview_job_id: int | None = None,
    ):
        try:
            source_year = FinancialYear.objects.get(id=source_year_id)
            target_year = FinancialYear.objects.select_for_update().get(id=target_year_id)
        except FinancialYear.DoesNotExist as error:
            raise DuplicationValidationError("Source or target financial year does not exist.") from error
        cls._validate_year_pair(source_year, target_year)

        if preview_job_id:
            try:
                job = DuplicationJob.objects.select_for_update().get(id=preview_job_id)
            except DuplicationJob.DoesNotExist as error:
                raise DuplicationValidationError("Preview job does not exist.") from error
            if job.target_financial_year_id != target_year.id or job.source_financial_year_id != source_year.id:
                raise DuplicationValidationError("Preview job does not match the selected source and target year.")
        else:
            job = cls.preview_duplication(source_year_id=source_year.id, target_year_id=target_year.id, actor=actor)
            job = DuplicationJob.objects.select_for_update().get(id=job.id)

        job.status = "running"
        job.save(update_fields=["status", "updated_at"])

        source_events = {
            event.id: event
            for event in CalendarEvent.objects.select_related("process_owner", "process_type").filter(
                id__in=[item["source_event_id"] for item in job.preview_payload.get("items", [])]
            )
        }

        created_events = []
        result_items = []
        total_skipped = 0

        for item in job.preview_payload.get("items", []):
            if item["action"] != "create":
                total_skipped += 1
                result_items.append({**item, "result": "skipped"})
                continue

            source_event = source_events[item["source_event_id"]]
            mapped_start = date.fromisoformat(item["mapped_start_date"]) if item["mapped_start_date"] else None
            mapped_end = date.fromisoformat(item["mapped_end_date"]) if item["mapped_end_date"] else None

            if cls._has_conflict(
                target_year_id=target_year.id,
                title=source_event.title,
                start_date=mapped_start,
                process_type_id=source_event.process_type_id,
                process_owner_id=source_event.process_owner_id,
            ):
                total_skipped += 1
                result_items.append(
                    {
                        **item,
                        "action": "conflict",
                        "conflict_reason": "An equivalent event exists at execution time.",
                        "result": "skipped",
                    }
                )
                continue

            created_events.append(
                CalendarEvent(
                    title=source_event.title,
                    description=source_event.description,
                    process_category=source_event.process_category,
                    start_date=mapped_start,
                    end_date=mapped_end,
                    is_unallocated=source_event.is_unallocated,
                    unallocated_window=source_event.unallocated_window,
                    summary_item=source_event.summary_item,
                    all_day=source_event.all_day,
                    financial_year=target_year,
                    process_type=source_event.process_type,
                    process_owner=source_event.process_owner,
                    reminder_days=source_event.reminder_days,
                    reminder_priority=source_event.reminder_priority,
                    status="draft",
                    source_event=source_event,
                    duplicated_from_financial_year=source_year,
                    created_by=actor,
                    updated_by=actor,
                )
            )
            result_items.append({**item, "result": "created"})

        inserted_events = CalendarEvent.objects.bulk_create(created_events)
        for created_event in inserted_events:
            EventChangeServiceInstance.log_created(
                event=created_event,
                changed_by=actor,
                change_reason="year_duplication",
            )
            create_audit_log(
                actor,
                "CREATE",
                created_event,
                metadata={"mode": "year_duplication", "source_financial_year_id": source_year.id, "job_id": job.id},
            )

        job.status = "completed"
        job.total_created_events = len(inserted_events)
        job.total_skipped_events = total_skipped
        job.total_conflicts = len([item for item in result_items if item.get("action") == "conflict"])
        job.result_payload = {
            "summary": {
                "total_source_events": job.total_source_events,
                "total_created_events": len(inserted_events),
                "total_skipped_events": total_skipped,
                "total_conflicts": job.total_conflicts,
            },
            "items": result_items,
        }
        job.completed_at = timezone.now()
        job.save(
            update_fields=[
                "status",
                "total_created_events",
                "total_skipped_events",
                "total_conflicts",
                "result_payload",
                "completed_at",
                "updated_at",
            ]
        )
        create_audit_log(actor, "UPDATE", job, metadata={"mode": "duplication_execute", "summary": job.result_payload.get("summary", {})})
        return job


YearDuplicationServiceInstance = YearDuplicationService()
