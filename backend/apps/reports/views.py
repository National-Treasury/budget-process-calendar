from __future__ import annotations

from django.http import HttpResponse
from rest_framework import serializers
from rest_framework.views import APIView

from apps.audits.services import create_audit_log
from apps.common.api_response import ok
from apps.common.permissions import IsEditorOrAbove, IsViewerOrAbove
from apps.reports.services.export_service import ExportServiceInstance
from apps.reports.services.report_service import ReportServiceInstance


class ReportFilterSerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=200)
    financial_year = serializers.IntegerField(required=False, min_value=1)
    process_type = serializers.IntegerField(required=False, min_value=1)
    process_owner = serializers.IntegerField(required=False, min_value=1)
    status = serializers.ChoiceField(choices=["draft", "active", "completed", "cancelled"], required=False)
    process_category = serializers.ChoiceField(choices=["internal", "external"], required=False)
    statuses = serializers.CharField(required=False, allow_blank=False)
    start_date_after = serializers.DateField(required=False)
    start_date_before = serializers.DateField(required=False)
    end_date_after = serializers.DateField(required=False)
    end_date_before = serializers.DateField(required=False)
    include_unknown_dates = serializers.BooleanField(required=False, allow_null=True)
    all_day = serializers.BooleanField(required=False, allow_null=True)
    summary_item = serializers.BooleanField(required=False, allow_null=True)
    ordering = serializers.ChoiceField(
        choices=["start_date", "-start_date", "title", "-title", "created_at", "-created_at"],
        required=False,
    )

    def validate(self, attrs):
        if attrs.get("start_date_after") and attrs.get("start_date_before"):
            if attrs["start_date_after"] > attrs["start_date_before"]:
                raise serializers.ValidationError({"start_date_before": "Must be on or after start_date_after."})
        if attrs.get("end_date_after") and attrs.get("end_date_before"):
            if attrs["end_date_after"] > attrs["end_date_before"]:
                raise serializers.ValidationError({"end_date_before": "Must be on or after end_date_after."})
        return attrs


class ReportsBaseView(APIView):
    filter_serializer_class = ReportFilterSerializer

    @staticmethod
    def _to_json_safe_value(value):
        if hasattr(value, "isoformat"):
            return value.isoformat()
        if isinstance(value, dict):
            return {key: ReportsBaseView._to_json_safe_value(item) for key, item in value.items()}
        if isinstance(value, list):
            return [ReportsBaseView._to_json_safe_value(item) for item in value]
        return value

    @classmethod
    def _json_safe_filters(cls, filters: dict):
        return {key: cls._to_json_safe_value(value) for key, value in filters.items()}

    def _validated_filters(self, request):
        allowed_keys = set(self.filter_serializer_class().fields.keys())
        payload = {key: value for key, value in request.query_params.items() if key in allowed_keys}
        serializer = self.filter_serializer_class(data=payload)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    @staticmethod
    def _download_response(*, content: bytes | str, filename: str, content_type: str):
        response = HttpResponse(content, content_type=content_type)
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response

    @staticmethod
    def _audit_export(*, user, export_type: str, row_count: int, filters: dict):
        create_audit_log(
            user,
            "READ",
            user,
            metadata={
                "mode": "report_export",
                "export_type": export_type,
                "row_count": row_count,
                "filters": ReportsBaseView._json_safe_filters(filters),
            },
        )


class ReportSummaryView(ReportsBaseView):
    permission_classes = [IsViewerOrAbove]

    def get(self, request):
        filters = self._validated_filters(request)
        data = ReportServiceInstance.summary(filters=filters)
        return ok(data)


class EventExportCsvView(ReportsBaseView):
    permission_classes = [IsEditorOrAbove]

    def get(self, request):
        filters = self._validated_filters(request)
        queryset = ReportServiceInstance.filtered_events(filters=filters)
        include_unknown_dates = bool(filters.get("include_unknown_dates"))
        rows = ReportServiceInstance.event_rows(queryset, include_unknown_dates=include_unknown_dates)
        csv_content = ExportServiceInstance.to_csv(
            headers=ReportServiceInstance.export_headers(include_unknown_dates=include_unknown_dates),
            rows=rows,
        )
        self._audit_export(user=request.user, export_type="events_csv", row_count=len(rows), filters=filters)
        return self._download_response(
            content=csv_content,
            filename="events-export.csv",
            content_type="text/csv; charset=utf-8",
        )


class EventExportXlsxView(ReportsBaseView):
    permission_classes = [IsEditorOrAbove]

    def get(self, request):
        filters = self._validated_filters(request)
        queryset = ReportServiceInstance.filtered_events(filters=filters)
        include_unknown_dates = bool(filters.get("include_unknown_dates"))
        rows = ReportServiceInstance.event_rows(queryset, include_unknown_dates=include_unknown_dates)
        xlsx_content = ExportServiceInstance.to_xlsx(
            headers=ReportServiceInstance.export_headers(include_unknown_dates=include_unknown_dates),
            rows=rows,
            sheet_name="Events",
        )
        self._audit_export(user=request.user, export_type="events_xlsx", row_count=len(rows), filters=filters)
        return self._download_response(
            content=xlsx_content,
            filename="events-export.xlsx",
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )


class EventExportPdfView(ReportsBaseView):
    permission_classes = [IsEditorOrAbove]

    def get(self, request):
        filters = self._validated_filters(request)
        queryset = ReportServiceInstance.filtered_events(filters=filters)
        sections = ReportServiceInstance.event_report_sections(queryset)
        row_count = sum(len(section["rows"]) for section in sections)
        pdf_content = ExportServiceInstance.to_pdf_sections(
            title="Budget Process Calendar Report",
            headers=ReportServiceInstance.PDF_EXPORT_HEADERS,
            sections=sections,
        )
        self._audit_export(user=request.user, export_type="events_pdf", row_count=row_count, filters=filters)
        return self._download_response(
            content=pdf_content,
            filename="events-export.pdf",
            content_type="application/pdf",
        )


class UpcomingExportCsvView(ReportsBaseView):
    permission_classes = [IsEditorOrAbove]

    def get(self, request):
        filters = self._validated_filters(request)
        queryset = ReportServiceInstance.upcoming_events(filters=filters)
        include_unknown_dates = bool(filters.get("include_unknown_dates"))
        rows = ReportServiceInstance.event_rows(queryset, include_unknown_dates=include_unknown_dates)
        csv_content = ExportServiceInstance.to_csv(
            headers=ReportServiceInstance.export_headers(include_unknown_dates=include_unknown_dates),
            rows=rows,
        )
        self._audit_export(user=request.user, export_type="upcoming_csv", row_count=len(rows), filters=filters)
        return self._download_response(
            content=csv_content,
            filename="upcoming-events-export.csv",
            content_type="text/csv; charset=utf-8",
        )


class OverdueExportCsvView(ReportsBaseView):
    permission_classes = [IsEditorOrAbove]

    def get(self, request):
        filters = self._validated_filters(request)
        queryset = ReportServiceInstance.overdue_events(filters=filters)
        include_unknown_dates = bool(filters.get("include_unknown_dates"))
        rows = ReportServiceInstance.event_rows(queryset, include_unknown_dates=include_unknown_dates)
        csv_content = ExportServiceInstance.to_csv(
            headers=ReportServiceInstance.export_headers(include_unknown_dates=include_unknown_dates),
            rows=rows,
        )
        self._audit_export(user=request.user, export_type="overdue_csv", row_count=len(rows), filters=filters)
        return self._download_response(
            content=csv_content,
            filename="overdue-events-export.csv",
            content_type="text/csv; charset=utf-8",
        )
