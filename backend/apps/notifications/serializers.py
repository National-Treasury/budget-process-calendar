from rest_framework import serializers

from apps.notifications.models import NotificationItem, NotificationPreferences, WebhookSubscription


class NotificationPreferencesSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreferences
        fields = [
            "id",
            "email_enabled",
            "in_app_enabled",
            "reminder_days_default",
            "digest_frequency",
            "notify_on_due_soon",
            "notify_on_overdue",
            "notify_on_status_change",
            "quiet_hours_start",
            "quiet_hours_end",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, attrs):
        start = attrs.get("quiet_hours_start")
        end = attrs.get("quiet_hours_end")
        instance = getattr(self, "instance", None)
        if instance:
            if start is None:
                start = instance.quiet_hours_start
            if end is None:
                end = instance.quiet_hours_end

        if (start and not end) or (end and not start):
            raise serializers.ValidationError("Provide both quiet_hours_start and quiet_hours_end or leave both empty.")
        return attrs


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
