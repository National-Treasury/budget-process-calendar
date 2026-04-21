from rest_framework import serializers

from apps.events.models import CalendarEvent
from apps.templates.models import EventTemplate


class EventTemplateSerializer(serializers.ModelSerializer):
    default_process_type_name = serializers.CharField(source="default_process_type.name", read_only=True)
    default_process_owner_name = serializers.CharField(source="default_process_owner.name", read_only=True)

    class Meta:
        model = EventTemplate
        fields = [
            "id",
            "name",
            "description",
            "title_template",
            "default_process_type",
            "default_process_type_name",
            "default_process_owner",
            "default_process_owner_name",
            "default_reminder_days",
            "default_status",
            "relative_start_offset_days",
            "relative_end_offset_days",
            "is_active",
            "created_by",
            "updated_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_by", "updated_by", "created_at", "updated_at"]

    def validate(self, attrs):
        start_offset = attrs.get("relative_start_offset_days", getattr(self.instance, "relative_start_offset_days", 0))
        end_offset = attrs.get("relative_end_offset_days", getattr(self.instance, "relative_end_offset_days", 0))
        if end_offset < start_offset:
            raise serializers.ValidationError({"relative_end_offset_days": "End offset cannot be before start offset."})
        return attrs

    def create(self, validated_data):
        user = self.context["request"].user
        validated_data["created_by"] = user
        validated_data["updated_by"] = user
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data["updated_by"] = self.context["request"].user
        return super().update(instance, validated_data)


class TemplateApplyOverridesSerializer(serializers.Serializer):
    title = serializers.CharField(required=False, max_length=255)
    process_owner = serializers.IntegerField(required=False, min_value=1)
    reminder_days = serializers.IntegerField(required=False, min_value=0)
    status = serializers.ChoiceField(required=False, choices=CalendarEvent.STATUS_CHOICES)


class TemplateApplySerializer(serializers.Serializer):
    financial_year_id = serializers.IntegerField(min_value=1)
    anchor_date = serializers.DateField()
    count = serializers.IntegerField(min_value=1, max_value=50, required=False, default=1)
    overrides = TemplateApplyOverridesSerializer(required=False, default=dict)
