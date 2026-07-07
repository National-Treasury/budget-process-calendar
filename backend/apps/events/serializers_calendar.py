from rest_framework import serializers

from apps.common.permissions import can_manage_process_type
from apps.events.models import CalendarEvent


class CalendarEventSummarySerializer(serializers.ModelSerializer):
    financial_year_name = serializers.CharField(source="financial_year.name", read_only=True)
    financial_year_locked = serializers.BooleanField(source="financial_year.is_locked", read_only=True)
    financial_year_archived = serializers.BooleanField(source="financial_year.is_archived", read_only=True)
    process_type_name = serializers.CharField(source="process_type.name", read_only=True)
    process_owner_name = serializers.SerializerMethodField()
    process_type_color = serializers.CharField(source="process_type.color", read_only=True, default="#64748b")
    can_manage = serializers.SerializerMethodField()

    def get_process_owner_name(self, obj):
        request = self.context.get("request")
        if not getattr(getattr(request, "user", None), "is_authenticated", False):
            return ""
        return obj.process_owner.name

    def get_can_manage(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return can_manage_process_type(user, obj.process_type_id)

    class Meta:
        model = CalendarEvent
        fields = [
            "id",
            "title",
            "description",
            "process_category",
            "start_date",
            "end_date",
            "is_unallocated",
            "unallocated_window",
            "summary_item",
            "all_day",
            "financial_year",
            "financial_year_name",
            "financial_year_locked",
            "financial_year_archived",
            "process_type",
            "process_type_name",
            "process_type_color",
            "process_owner",
            "process_owner_name",
            "reminder_days",
            "reminder_priority",
            "status",
            "can_manage",
        ]


class CalendarHolidaySummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    date = serializers.DateField()
    observed_date = serializers.DateField(allow_null=True)
    is_public_holiday = serializers.BooleanField()


class CalendarDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    events = CalendarEventSummarySerializer(many=True)
    holidays = CalendarHolidaySummarySerializer(many=True)


class MonthlyCalendarResponseSerializer(serializers.Serializer):
    month = serializers.IntegerField()
    year = serializers.IntegerField()
    days = CalendarDaySerializer(many=True)


class AnnualCalendarMonthSerializer(serializers.Serializer):
    month = serializers.IntegerField()
    year = serializers.IntegerField()
    days = CalendarDaySerializer(many=True)


class AnnualCalendarResponseSerializer(serializers.Serializer):
    year = serializers.CharField()
    months = AnnualCalendarMonthSerializer(many=True)
