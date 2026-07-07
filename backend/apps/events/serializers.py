from rest_framework import serializers

from apps.common.permissions import can_manage_process_type

from .models import CalendarEvent, EventHistory, RecurringEvent


class CalendarEventWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = CalendarEvent
        fields = [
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
            "process_type",
            "process_owner",
            "reminder_days",
            "reminder_priority",
            "status",
        ]
        extra_kwargs = {
            "reminder_days": {"required": False, "default": 0},
            "reminder_priority": {"required": False, "default": "standard"},
            "status": {"required": False, "default": "active"},
        }

    def validate(self, attrs):
        from apps.events.services.workflow_service import WorkflowService

        instance = getattr(self, "instance", None)
        request = self.context.get("request")
        actor = getattr(request, "user", None)
        if attrs.get("is_unallocated") is True and self.instance:
            attrs.setdefault("start_date", None)
            attrs.setdefault("end_date", None)

        is_unallocated = attrs.get("is_unallocated", getattr(self.instance, "is_unallocated", False))
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))

        if is_unallocated:
            if start_date is not None or end_date is not None:
                raise serializers.ValidationError(
                    {
                        "start_date": "Unallocated events cannot have dates.",
                        "end_date": "Unallocated events cannot have dates.",
                    }
                )
            return attrs

        if start_date is None:
            raise serializers.ValidationError({"start_date": "Start date is required unless the event is marked as unallocated."})

        if start_date:
            try:
                if not instance or start_date != instance.start_date:
                    WorkflowService.validate_not_past_date(start_date, actor=actor)
                WorkflowService.validate_workday(start_date)
            except ValueError as e:
                raise serializers.ValidationError({"start_date": str(e)})

        if end_date:
            try:
                if not instance or end_date != instance.end_date:
                    WorkflowService.validate_not_past_date(end_date, actor=actor)
                WorkflowService.validate_workday(end_date)
            except ValueError as e:
                raise serializers.ValidationError({"end_date": str(e)})

        if end_date and start_date and end_date < start_date:
            raise serializers.ValidationError({"end_date": "End date cannot be before start date."})
        return attrs


class CalendarEventSerializer(CalendarEventWriteSerializer):
    financial_year_name = serializers.CharField(source="financial_year.name", read_only=True)
    financial_year_locked = serializers.BooleanField(source="financial_year.is_locked", read_only=True)
    financial_year_archived = serializers.BooleanField(source="financial_year.is_archived", read_only=True)
    process_type_name = serializers.CharField(source="process_type.name", read_only=True)
    process_type_color = serializers.CharField(source="process_type.color", read_only=True, default="#64748b")
    process_owner_name = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()

    def get_process_owner_name(self, obj):
        request = self.context.get("request")
        if request is not None and not getattr(getattr(request, "user", None), "is_authenticated", False):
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
            *CalendarEventWriteSerializer.Meta.fields,
            "financial_year_name",
            "financial_year_locked",
            "financial_year_archived",
            "process_type_name",
            "process_type_color",
            "process_owner_name",
            "can_manage",
            "recurring_event",
            "source_event",
            "duplicated_from_financial_year",
            "status_changed_at",
            "status_changed_by",
            "created_by",
            "updated_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "source_event",
            "duplicated_from_financial_year",
            "status_changed_at",
            "status_changed_by",
            "created_by",
            "updated_by",
            "created_at",
            "updated_at",
        ]

    def create(self, validated_data):
        user = self.context["request"].user
        validated_data["created_by"] = user
        validated_data["updated_by"] = user
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data["updated_by"] = self.context["request"].user
        return super().update(instance, validated_data)


class BulkCreateEventsSerializer(serializers.Serializer):
    events = CalendarEventWriteSerializer(many=True)


class BulkUpdateEventsSerializer(serializers.Serializer):
    event_ids = serializers.ListField(child=serializers.IntegerField(min_value=1), allow_empty=False)
    status = serializers.ChoiceField(choices=CalendarEvent.STATUS_CHOICES, required=False)
    reminder_days = serializers.IntegerField(min_value=0, required=False)
    reminder_priority = serializers.ChoiceField(choices=CalendarEvent.REMINDER_PRIORITY_CHOICES, required=False)

    def validate(self, attrs):
        if "status" not in attrs and "reminder_days" not in attrs and "reminder_priority" not in attrs:
            raise serializers.ValidationError("Provide at least one field to update.")
        return attrs


class BulkDeleteEventsSerializer(serializers.Serializer):
    event_ids = serializers.ListField(child=serializers.IntegerField(min_value=1), allow_empty=False)


class RecurringEventBaseSerializer(serializers.ModelSerializer):
    class Meta:
        model = RecurringEvent
        fields = ["id", "base_event", "recurrence_type", "interval", "end_date", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_interval(self, value):
        if value < 1:
            raise serializers.ValidationError("Interval must be at least 1.")
        return value

    def validate(self, attrs):
        base_event = attrs.get("base_event", getattr(self.instance, "base_event", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))

        if base_event and not base_event.start_date:
            raise serializers.ValidationError({"base_event": "Unallocated events cannot be used as a recurring base event."})
        if base_event and end_date and end_date <= base_event.start_date:
            raise serializers.ValidationError({"end_date": "End date must be after the base event start date."})
        if base_event and base_event.recurring_event_id:
            raise serializers.ValidationError({"base_event": "Generated recurring instances cannot be used as a base event."})
        if base_event:
            existing_rule = RecurringEvent.objects.filter(base_event_id=base_event.id)
            if self.instance:
                existing_rule = existing_rule.exclude(id=self.instance.id)
            if existing_rule.exists():
                raise serializers.ValidationError({"base_event": "A recurring rule already exists for this base event."})

        return attrs


class RecurringEventSerializer(RecurringEventBaseSerializer):
    base_event_title = serializers.CharField(source="base_event.title", read_only=True)
    generated_instances_count = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()

    class Meta(RecurringEventBaseSerializer.Meta):
        fields = [*RecurringEventBaseSerializer.Meta.fields, "base_event_title", "generated_instances_count", "can_manage"]

    def get_generated_instances_count(self, obj):
        return obj.generated_events.count()

    def get_can_manage(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return can_manage_process_type(user, obj.base_event.process_type_id)


class EventHistorySerializer(serializers.ModelSerializer):
    changed_by_email = serializers.CharField(source="changed_by.email", read_only=True)

    class Meta:
        model = EventHistory
        fields = [
            "id",
            "event",
            "event_id_snapshot",
            "field_name",
            "old_value",
            "new_value",
            "action",
            "changed_by",
            "changed_by_email",
            "change_reason",
            "created_at",
        ]
        read_only_fields = fields
