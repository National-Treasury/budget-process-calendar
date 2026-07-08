from rest_framework import serializers

from apps.events.models import CalendarEvent, SavedView
from apps.events.services.workflow_service import WorkflowService


class DuplicationPreviewRequestSerializer(serializers.Serializer):
    source_financial_year_id = serializers.IntegerField(min_value=1)


class DuplicationExecuteRequestSerializer(serializers.Serializer):
    source_financial_year_id = serializers.IntegerField(min_value=1)
    preview_job_id = serializers.IntegerField(min_value=1, required=False)


class BulkShiftDatesRequestSerializer(serializers.Serializer):
    event_ids = serializers.ListField(child=serializers.IntegerField(min_value=1), allow_empty=False)
    shift_days = serializers.IntegerField()


class BulkUpdateFieldsPayloadSerializer(serializers.Serializer):
    process_owner = serializers.IntegerField(min_value=1, required=False)
    process_type = serializers.IntegerField(min_value=1, required=False)
    reminder_days = serializers.IntegerField(min_value=0, required=False)
    reminder_priority = serializers.ChoiceField(choices=CalendarEvent.REMINDER_PRIORITY_CHOICES, required=False)
    status = serializers.ChoiceField(choices=CalendarEvent.STATUS_CHOICES, required=False)

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("Provide at least one supported field to update.")
        return attrs


class BulkUpdateFieldsRequestSerializer(serializers.Serializer):
    event_ids = serializers.ListField(child=serializers.IntegerField(min_value=1), allow_empty=False)
    updates = BulkUpdateFieldsPayloadSerializer()


class EventSearchQuerySerializer(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=200)
    financial_year = serializers.IntegerField(required=False, min_value=1)
    process_type = serializers.IntegerField(required=False, min_value=1)
    process_owner = serializers.IntegerField(required=False, min_value=1)
    process_category = serializers.ChoiceField(choices=CalendarEvent.PROCESS_CATEGORY_CHOICES, required=False)
    status = serializers.ChoiceField(choices=CalendarEvent.STATUS_CHOICES, required=False)
    statuses = serializers.CharField(required=False, allow_blank=False)
    start_date_after = serializers.DateField(required=False)
    start_date_before = serializers.DateField(required=False)
    end_date_after = serializers.DateField(required=False)
    end_date_before = serializers.DateField(required=False)
    include_unknown_dates = serializers.BooleanField(required=False, allow_null=True)
    all_day = serializers.BooleanField(required=False, allow_null=True)
    is_unallocated = serializers.BooleanField(required=False, allow_null=True)
    unallocated_month = serializers.IntegerField(required=False, min_value=1, max_value=12)
    summary_item = serializers.BooleanField(required=False, allow_null=True)
    ordering = serializers.ChoiceField(
        choices=[
            "start_date",
            "-start_date",
            "end_date",
            "-end_date",
            "title",
            "-title",
            "summary_item",
            "-summary_item",
            "process_type__name",
            "-process_type__name",
            "process_owner__name",
            "-process_owner__name",
            "reminder_days",
            "-reminder_days",
            "status",
            "-status",
            "created_at",
            "-created_at",
        ],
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


class SavedViewSerializer(serializers.ModelSerializer):
    class Meta:
        model = SavedView
        fields = ["id", "name", "filters", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate_filters(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Filters must be an object.")
        allowed_keys = {
            "q",
            "status",
            "statuses",
            "financial_year",
            "process_type",
            "process_owner",
            "start_date_after",
            "start_date_before",
            "end_date_after",
            "end_date_before",
            "include_unknown_dates",
            "all_day",
            "is_unallocated",
            "summary_item",
            "ordering",
        }
        unsupported = [key for key in value.keys() if key not in allowed_keys]
        if unsupported:
            raise serializers.ValidationError(f"Unsupported filters: {', '.join(sorted(unsupported))}")
        return value

    def create(self, validated_data):
        validated_data["user"] = self.context["request"].user
        return super().create(validated_data)


class EventMoveRequestSerializer(serializers.Serializer):
    start_date = serializers.DateField()

    def validate_start_date(self, value):
        request = self.context.get("request")
        actor = getattr(request, "user", None)
        try:
            WorkflowService.validate_not_past_date(value, actor=actor)
        except ValueError as error:
            raise serializers.ValidationError(str(error))
        return value


class EventInlineUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(required=False, max_length=255)
    description = serializers.CharField(required=False, allow_blank=True)
    unallocated_window = serializers.CharField(required=False, allow_blank=True, max_length=255)
    reminder_days = serializers.IntegerField(required=False, min_value=0)
    reminder_priority = serializers.ChoiceField(choices=CalendarEvent.REMINDER_PRIORITY_CHOICES, required=False)
    status = serializers.ChoiceField(choices=CalendarEvent.STATUS_CHOICES, required=False)
    process_owner = serializers.IntegerField(required=False, min_value=1)
    process_type = serializers.IntegerField(required=False, min_value=1)
    all_day = serializers.BooleanField(required=False)
    is_unallocated = serializers.BooleanField(required=False)
    summary_item = serializers.BooleanField(required=False)
    start_date = serializers.DateField(required=False, allow_null=True)
    end_date = serializers.DateField(required=False, allow_null=True)

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("Provide at least one field to update.")

        if attrs.get("is_unallocated") is True:
            attrs.setdefault("start_date", None)
            attrs.setdefault("end_date", None)

        start_date = attrs.get("start_date")
        end_date = attrs.get("end_date")
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({"end_date": "End date cannot be before start date."})

        instance = getattr(self, "instance", None)
        merged_is_unallocated = attrs.get("is_unallocated", getattr(instance, "is_unallocated", False))
        if instance:
            merged_start = start_date if "start_date" in attrs else instance.start_date
            merged_end = end_date if "end_date" in attrs else instance.end_date
        else:
            merged_start = start_date
            merged_end = end_date

        if merged_is_unallocated:
            if merged_start is not None or merged_end is not None:
                raise serializers.ValidationError(
                    {
                        "start_date": "Unallocated events cannot have dates.",
                        "end_date": "Unallocated events cannot have dates.",
                    }
                )
            return attrs

        if merged_start is None:
            raise serializers.ValidationError({"start_date": "Start date is required unless the event is marked as unallocated."})

        if start_date and (not instance or start_date != instance.start_date):
            try:
                request = self.context.get("request")
                actor = getattr(request, "user", None)
                WorkflowService.validate_not_past_date(start_date, actor=actor)
                WorkflowService.validate_workday(start_date)
            except ValueError as error:
                raise serializers.ValidationError({"start_date": str(error)})
        if end_date and (not instance or end_date != instance.end_date):
            try:
                request = self.context.get("request")
                actor = getattr(request, "user", None)
                WorkflowService.validate_not_past_date(end_date, actor=actor)
                WorkflowService.validate_workday(end_date)
            except ValueError as error:
                raise serializers.ValidationError({"end_date": str(error)})

        if instance:
            if merged_end and merged_end < merged_start:
                raise serializers.ValidationError({"end_date": "End date cannot be before start date."})
        return attrs
