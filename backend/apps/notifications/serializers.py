from rest_framework import serializers

from apps.calendar_master.models import ProcessType
from apps.notifications.models import NotificationItem, NotificationPreferences, WebhookSubscription


class WebhookSubscriptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebhookSubscription
        fields = [
            "id",
            "name",
            "target_url",
            "event_types",
            "secret",
            "is_active",
            "last_tested_at",
            "last_delivery_at",
            "last_status_code",
            "last_error",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "last_tested_at", "last_delivery_at", "last_status_code", "last_error", "created_at", "updated_at"]

    def validate_event_types(self, value):
        if not isinstance(value, list) or not value:
            raise serializers.ValidationError("Provide at least one event type.")
        for item in value:
            if not isinstance(item, str) or not item.strip():
                raise serializers.ValidationError("Event types must be non-empty strings.")
        return value


class WebhookTestRequestSerializer(serializers.Serializer):
    webhook_id = serializers.IntegerField(min_value=1)
    event_type = serializers.CharField(required=False, allow_blank=True, max_length=120)
    payload = serializers.JSONField(required=False)


class NotificationItemSerializer(serializers.ModelSerializer):
    event_title = serializers.CharField(source="event.title", read_only=True)

    class Meta:
        model = NotificationItem
        fields = [
            "id",
            "notification_type",
            "title",
            "message",
            "grouped_key",
            "batch_count",
            "is_read",
            "metadata",
            "event",
            "event_title",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class NotificationPreferencesSerializer(serializers.ModelSerializer):
    process_types = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=ProcessType.objects.filter(is_active=True).order_by("name"),
        required=False,
    )

    class Meta:
        model = NotificationPreferences
        fields = [
            "email_enabled",
            "in_app_enabled",
            "reminder_days_default",
            "digest_frequency",
            "notify_on_due_soon",
            "process_types",
            "quiet_hours_start",
            "quiet_hours_end",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]
