from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from apps.common.api_response import ok
from apps.common.permissions import IsViewerOrReadOnly, get_assigned_process_type_ids, is_process_admin_scoped
from apps.events.serializers_calendar import AnnualCalendarResponseSerializer, MonthlyCalendarResponseSerializer
from apps.events.services.calendar_service import get_annual_calendar, get_monthly_calendar


class CalendarBaseView(APIView):
    permission_classes = [AllowAny]

    def get_permissions(self):
        return [IsViewerOrReadOnly()]

    @staticmethod
    def _parse_optional_int(value):
        return int(value) if value not in [None, ""] else None

    @staticmethod
    def _parse_optional_bool(value):
        if value in [None, ""]:
            return None
        return str(value).lower() in {"1", "true", "yes"}

    @staticmethod
    def _parse_process_category(value):
        return value if value in {"internal", "external"} else None

    def _scoped_process_type_ids(self, request):
        if is_process_admin_scoped(request.user):
            return get_assigned_process_type_ids(request.user)
        return None

    def _process_category(self, request):
        requested = self._parse_process_category(request.query_params.get("process_category"))
        if not getattr(request.user, "is_authenticated", False):
            return "external"
        return requested


class MonthlyCalendarView(CalendarBaseView):
    def get(self, request):
        year = int(request.query_params.get("year"))
        month = int(request.query_params.get("month"))
        payload = get_monthly_calendar(
            year=year,
            month=month,
            financial_year_id=self._parse_optional_int(request.query_params.get("financial_year")),
            process_type_id=self._parse_optional_int(request.query_params.get("process_type")),
            process_type_ids=self._scoped_process_type_ids(request),
            process_owner_id=self._parse_optional_int(request.query_params.get("process_owner")),
            process_category=self._process_category(request),
            summary_item=self._parse_optional_bool(request.query_params.get("summary_item")),
        )
        return ok(MonthlyCalendarResponseSerializer(payload, context={"request": request}).data)


class AnnualCalendarView(CalendarBaseView):
    def get(self, request):
        payload = get_annual_calendar(
            financial_year_id=int(request.query_params.get("financial_year")),
            process_type_id=self._parse_optional_int(request.query_params.get("process_type")),
            process_type_ids=self._scoped_process_type_ids(request),
            process_owner_id=self._parse_optional_int(request.query_params.get("process_owner")),
            process_category=self._process_category(request),
            summary_item=self._parse_optional_bool(request.query_params.get("summary_item")),
        )
        return ok(AnnualCalendarResponseSerializer(payload, context={"request": request}).data)
