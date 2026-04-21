from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    CalendarEventViewSet,
    EventBulkCreateView,
    EventBulkDeleteView,
    EventBulkUpdateView,
    EventDuplicateView,
    RecurringEventDeleteView,
    RecurringEventListCreateView,
)
from .views_calendar import AnnualCalendarView, MonthlyCalendarView
from .views_actions import (
    duplication_preview, duplication_execute,
    bulk_shift_dates, bulk_update_fields, bulk_upload_budget_workbook
)
from .views_sprint6 import (
    event_history,
    event_search,
    inline_edit_event,
    move_event,
    saved_view_delete,
    saved_views,
)


router = DefaultRouter(trailing_slash=False)
router.register("events", CalendarEventViewSet, basename="event")

urlpatterns = [
    path("calendar/monthly", MonthlyCalendarView.as_view(), name="calendar-monthly"),
    path("calendar/annual", AnnualCalendarView.as_view(), name="calendar-annual"),
    path("events/bulk-create", EventBulkCreateView.as_view(), name="event-bulk-create"),
    path("events/bulk-update", EventBulkUpdateView.as_view(), name="event-bulk-update"),
    path("events/bulk-delete", EventBulkDeleteView.as_view(), name="event-bulk-delete"),
    path("events/<int:pk>/duplicate", EventDuplicateView.as_view(), name="event-duplicate"),
    path("events/bulk-shift-dates", bulk_shift_dates, name="event-bulk-shift-dates"),
    path("events/bulk-update-fields", bulk_update_fields, name="event-bulk-update-fields"),
    path("events/bulk-upload", bulk_upload_budget_workbook, name="event-bulk-upload"),
    path("events/search", event_search, name="event-search"),
    path("events/<int:pk>/history", event_history, name="event-history"),
    path("events/<int:pk>/move", move_event, name="event-move"),
    path("events/<int:pk>/inline", inline_edit_event, name="event-inline"),
    path("saved-views", saved_views, name="saved-views"),
    path("saved-views/<int:pk>", saved_view_delete, name="saved-view-delete"),
    path("financial-years/<int:target_year_id>/duplicate/preview", duplication_preview, name="duplication-preview"),
    path("financial-years/<int:target_year_id>/duplicate/execute", duplication_execute, name="duplication-execute"),
    path("recurring-events", RecurringEventListCreateView.as_view(), name="recurring-events"),
    path("recurring-events/<int:pk>", RecurringEventDeleteView.as_view(), name="recurring-event-delete"),
] + router.urls
