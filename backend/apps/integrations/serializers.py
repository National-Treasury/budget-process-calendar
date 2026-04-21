from __future__ import annotations

from rest_framework import serializers

from apps.integrations.models import IntegrationSettings


class IntegrationSettingsSerializer(serializers.ModelSerializer):
    ics_url = serializers.SerializerMethodField()
    has_microsoft_access_token = serializers.SerializerMethodField()
    has_microsoft_refresh_token = serializers.SerializerMethodField()

    class Meta:
        model = IntegrationSettings
        fields = [
            "ics_token",
            "ics_url",
            "microsoft_connected",
            "microsoft_account_email",
            "microsoft_token_expires_at",
            "has_microsoft_access_token",
            "has_microsoft_refresh_token",
            "teams_notifications_enabled",
            "teams_webhook_url",
            "updated_at",
        ]
        read_only_fields = [
            "ics_token",
            "ics_url",
            "microsoft_connected",
            "microsoft_account_email",
            "microsoft_token_expires_at",
            "has_microsoft_access_token",
            "has_microsoft_refresh_token",
            "updated_at",
        ]

    def get_ics_url(self, obj):
        request = self.context.get("request")
        if not request:
            return ""
        return request.build_absolute_uri(f"/api/v1/integrations/ics?token={obj.ics_token}")

    def get_has_microsoft_access_token(self, obj):
        return bool(obj.microsoft_access_token_encrypted)

    def get_has_microsoft_refresh_token(self, obj):
        return bool(obj.microsoft_refresh_token_encrypted)


class IntegrationSettingsUpdateSerializer(serializers.Serializer):
    teams_notifications_enabled = serializers.BooleanField(required=False)
    teams_webhook_url = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    regenerate_ics_token = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        enabled = attrs.get("teams_notifications_enabled")
        webhook_url = attrs.get("teams_webhook_url")
        instance: IntegrationSettings | None = self.context.get("settings")

        if enabled is None and instance:
            enabled = instance.teams_notifications_enabled
        if webhook_url is None and instance:
            webhook_url = instance.teams_webhook_url

        if enabled and not webhook_url:
            raise serializers.ValidationError({"teams_webhook_url": "A Teams webhook URL is required when Teams notifications are enabled."})
        return attrs


class MicrosoftConnectSerializer(serializers.Serializer):
    authorization_code = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    redirect_uri = serializers.CharField(required=False, allow_blank=True, max_length=2000)
