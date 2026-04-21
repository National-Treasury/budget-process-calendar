import django_filters

from .models import CalendarEvent


class CalendarEventFilter(django_filters.FilterSet):
    start_date__gte = django_filters.DateFilter(field_name="start_date", lookup_expr="gte")
    start_date__lte = django_filters.DateFilter(field_name="start_date", lookup_expr="lte")
    start_date_after = django_filters.DateFilter(field_name="start_date", lookup_expr="gte")
    start_date_before = django_filters.DateFilter(field_name="start_date", lookup_expr="lte")

    class Meta:
        model = CalendarEvent
        fields = ["financial_year", "process_type", "process_owner", "status", "is_unallocated", "summary_item"]
