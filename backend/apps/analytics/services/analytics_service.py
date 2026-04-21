from __future__ import annotations

from datetime import date, timedelta

from django.db.models import Count, Q

from apps.calendar_master.models import FinancialYear
from apps.events.models import CalendarEvent


class AnalyticsService:
    ACTIVE_STATUSES = {"draft", "active"}

    @staticmethod
    def _parse_int(value):
        if value in (None, ""):
            return None
        return int(value)

    @classmethod
    def _get_filtered_events(cls, *, financial_year_id=None, process_type_id=None, process_owner_id=None):
        queryset = CalendarEvent.objects.select_related("financial_year", "process_type", "process_owner")
        if financial_year_id:
            queryset = queryset.filter(financial_year_id=cls._parse_int(financial_year_id))
        if process_type_id:
            queryset = queryset.filter(process_type_id=cls._parse_int(process_type_id))
        if process_owner_id:
            queryset = queryset.filter(process_owner_id=cls._parse_int(process_owner_id))
        return queryset

    @classmethod
    def _trend_periods(cls, *, financial_year_id=None):
        parsed_year_id = cls._parse_int(financial_year_id)
        if parsed_year_id:
            financial_year = FinancialYear.objects.get(pk=parsed_year_id)
            current = date(financial_year.start_date.year, financial_year.start_date.month, 1)
            periods = []
            while current <= financial_year.end_date:
                periods.append(current)
                if current.month == 12:
                    current = date(current.year + 1, 1, 1)
                else:
                    current = date(current.year, current.month + 1, 1)
            return periods

        today = date.today()
        current = date(today.year, today.month, 1)
        periods = []
        for offset in range(5, -1, -1):
            month = current.month - offset
            year = current.year
            while month <= 0:
                month += 12
                year -= 1
            periods.append(date(year, month, 1))
        return periods

    @classmethod
    def get_trends(cls, *, financial_year_id=None, process_type_id=None, process_owner_id=None):
        queryset = cls._get_filtered_events(
            financial_year_id=financial_year_id,
            process_type_id=process_type_id,
            process_owner_id=process_owner_id,
        )
        grouped = queryset.values("start_date__year", "start_date__month").annotate(
            total_events=Count("id"),
            completed_events=Count("id", filter=Q(status="completed")),
            active_events=Count("id", filter=Q(status="active")),
            draft_events=Count("id", filter=Q(status="draft")),
            cancelled_events=Count("id", filter=Q(status="cancelled")),
        )
        grouped_map = {(row["start_date__year"], row["start_date__month"]): row for row in grouped}

        periods = []
        for month_start in cls._trend_periods(financial_year_id=financial_year_id):
            row = grouped_map.get((month_start.year, month_start.month), {})
            periods.append(
                {
                    "month": month_start.isoformat(),
                    "label": month_start.strftime("%b %Y"),
                    "total_events": row.get("total_events", 0),
                    "completed_events": row.get("completed_events", 0),
                    "active_events": row.get("active_events", 0),
                    "draft_events": row.get("draft_events", 0),
                    "cancelled_events": row.get("cancelled_events", 0),
                }
            )
        return {"periods": periods}

    @staticmethod
    def _completion_breakdown(queryset, key_field: str):
        rows = queryset.values(key_field).annotate(
            total_events=Count("id"),
            completed_events=Count("id", filter=Q(status="completed")),
        )
        output = []
        for row in rows:
            total_events = row["total_events"]
            completed_events = row["completed_events"]
            output.append(
                {
                    "label": row[key_field] or "Unassigned",
                    "total_events": total_events,
                    "completed_events": completed_events,
                    "completion_rate": round((completed_events / total_events) * 100, 1) if total_events else 0.0,
                }
            )
        output.sort(key=lambda item: (-item["completion_rate"], item["label"]))
        return output

    @classmethod
    def get_completion_rate(cls, *, financial_year_id=None, process_type_id=None, process_owner_id=None, group_by="process_type"):
        queryset = cls._get_filtered_events(
            financial_year_id=financial_year_id,
            process_type_id=process_type_id,
            process_owner_id=process_owner_id,
        )
        total_events = queryset.count()
        completed_events = queryset.filter(status="completed").count()
        completion_rate = round((completed_events / total_events) * 100, 1) if total_events else 0.0

        if group_by == "process_owner":
            key_field = "process_owner__name"
        else:
            key_field = "process_type__name"

        by_financial_year_rows = queryset.values("financial_year__id", "financial_year__name").annotate(
            total_events=Count("id"),
            completed_events=Count("id", filter=Q(status="completed")),
        )
        by_financial_year = []
        for row in by_financial_year_rows:
            year_total = row["total_events"]
            year_completed = row["completed_events"]
            by_financial_year.append(
                {
                    "financial_year_id": row["financial_year__id"],
                    "label": row["financial_year__name"],
                    "total_events": year_total,
                    "completed_events": year_completed,
                    "completion_rate": round((year_completed / year_total) * 100, 1) if year_total else 0.0,
                }
            )
        by_financial_year.sort(key=lambda item: item["label"])

        events_per_process_owner = cls._completion_breakdown(queryset, "process_owner__name")
        breakdown = cls._completion_breakdown(queryset, key_field)

        return {
            "total_events": total_events,
            "completed_events": completed_events,
            "completion_rate": completion_rate,
            "group_by": group_by,
            "breakdown": breakdown,
            "by_financial_year": by_financial_year,
            "events_per_process_owner": events_per_process_owner,
        }

    @classmethod
    def get_overdue_rate(cls, *, financial_year_id=None, process_type_id=None, process_owner_id=None, reference_date=None):
        target_date = reference_date or date.today()
        queryset = cls._get_filtered_events(
            financial_year_id=financial_year_id,
            process_type_id=process_type_id,
            process_owner_id=process_owner_id,
        )
        total_events = queryset.count()
        overdue_q = Q(status__in=cls.ACTIVE_STATUSES) & (
            Q(end_date__lt=target_date) | (Q(end_date__isnull=True) & Q(start_date__lt=target_date))
        )
        overdue_events = queryset.filter(overdue_q)
        overdue_count = overdue_events.count()
        overdue_rate = round((overdue_count / total_events) * 100, 1) if total_events else 0.0

        due_within_7_days = queryset.filter(
            status__in=cls.ACTIVE_STATUSES,
            start_date__gte=target_date,
            start_date__lte=target_date + timedelta(days=7),
        ).count()

        overdue_by_owner = overdue_events.values("process_owner__name").annotate(total_events=Count("id"))
        overdue_owner_breakdown = [
            {"label": row["process_owner__name"] or "Unassigned", "overdue_events": row["total_events"]}
            for row in overdue_by_owner
        ]
        overdue_owner_breakdown.sort(key=lambda item: (-item["overdue_events"], item["label"]))

        return {
            "reference_date": target_date.isoformat(),
            "total_events": total_events,
            "overdue_events": overdue_count,
            "overdue_rate": overdue_rate,
            "due_within_7_days": due_within_7_days,
            "overdue_by_process_owner": overdue_owner_breakdown,
        }


AnalyticsServiceInstance = AnalyticsService()
