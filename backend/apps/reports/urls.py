from django.urls import path

from apps.reports.views import (
    EventExportCsvView,
    EventExportPdfView,
    EventExportXlsxView,
    OverdueExportCsvView,
    ReportSummaryView,
    UpcomingExportCsvView,
)


urlpatterns = [
    path("reports/summary", ReportSummaryView.as_view(), name="reports-summary"),
    path("reports/events/export.csv", EventExportCsvView.as_view(), name="reports-events-export-csv"),
    path("reports/events/export.xlsx", EventExportXlsxView.as_view(), name="reports-events-export-xlsx"),
    path("reports/events/export.pdf", EventExportPdfView.as_view(), name="reports-events-export-pdf"),
    path("reports/upcoming/export.csv", UpcomingExportCsvView.as_view(), name="reports-upcoming-export-csv"),
    path("reports/overdue/export.csv", OverdueExportCsvView.as_view(), name="reports-overdue-export-csv"),
]
