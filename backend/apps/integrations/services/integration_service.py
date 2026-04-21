from __future__ import annotations

from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.integrations.models import IntegrationSettings, OutlookEventMapping, generate_ics_token
from apps.integrations.services.microsoft_oauth_service import MicrosoftOAuthServiceInstance
from apps.integrations.services.security_service import TokenCipherInstance


class IntegrationService:
    @staticmethod
    def get_or_create_settings(user):
        settings, _ = IntegrationSettings.objects.get_or_create(user=user)
        return settings

    @staticmethod
    def get_by_ics_token(token: str) -> IntegrationSettings | None:
        if not token:
            return None
        return IntegrationSettings.objects.select_related("user").filter(ics_token=token).first()

    @staticmethod
    def build_ics_url(*, request, settings: IntegrationSettings) -> str:
        return request.build_absolute_uri(f"/api/v1/integrations/ics?token={settings.ics_token}")

    @classmethod
    @transaction.atomic
    def regenerate_ics_token(cls, *, user) -> IntegrationSettings:
        settings = cls.get_or_create_settings(user)
        settings.ics_token = generate_ics_token()
        settings.save(update_fields=["ics_token", "updated_at"])
        return settings

    @classmethod
    @transaction.atomic
    def update_settings(
        cls,
        *,
        user,
        teams_notifications_enabled: bool | None = None,
        teams_webhook_url: str | None = None,
        regenerate_ics_token: bool = False,
    ) -> IntegrationSettings:
        settings = cls.get_or_create_settings(user)
        if teams_notifications_enabled is not None:
            settings.teams_notifications_enabled = teams_notifications_enabled
        if teams_webhook_url is not None:
            settings.teams_webhook_url = teams_webhook_url.strip()
        if regenerate_ics_token:
            settings.ics_token = generate_ics_token()
        settings.save(update_fields=["teams_notifications_enabled", "teams_webhook_url", "ics_token", "updated_at"])
        return settings

    @classmethod
    @transaction.atomic
    def connect_microsoft(
        cls,
        *,
        user,
        authorization_code: str | None = None,
        redirect_uri: str | None = None,
    ) -> IntegrationSettings:
        settings = cls.get_or_create_settings(user)
        token_payload = MicrosoftOAuthServiceInstance.exchange_authorization_code(
            authorization_code=authorization_code or "local-dev",
            redirect_uri=redirect_uri,
        )
        settings.microsoft_connected = True
        settings.microsoft_account_email = token_payload.get("account_email", "")
        settings.microsoft_access_token_encrypted = TokenCipherInstance.encrypt(token_payload.get("access_token"))
        settings.microsoft_refresh_token_encrypted = TokenCipherInstance.encrypt(token_payload.get("refresh_token"))
        settings.microsoft_token_expires_at = MicrosoftOAuthServiceInstance.token_expiry(token_payload.get("expires_in", 3600))
        settings.save(
            update_fields=[
                "microsoft_connected",
                "microsoft_account_email",
                "microsoft_access_token_encrypted",
                "microsoft_refresh_token_encrypted",
                "microsoft_token_expires_at",
                "updated_at",
            ]
        )
        return settings

    @classmethod
    @transaction.atomic
    def disconnect_microsoft(cls, *, user) -> IntegrationSettings:
        settings = cls.get_or_create_settings(user)
        settings.microsoft_connected = False
        settings.microsoft_account_email = ""
        settings.microsoft_access_token_encrypted = ""
        settings.microsoft_refresh_token_encrypted = ""
        settings.microsoft_token_expires_at = None
        settings.save(
            update_fields=[
                "microsoft_connected",
                "microsoft_account_email",
                "microsoft_access_token_encrypted",
                "microsoft_refresh_token_encrypted",
                "microsoft_token_expires_at",
                "updated_at",
            ]
        )
        OutlookEventMapping.objects.filter(integration_settings=settings).delete()
        return settings

    @staticmethod
    def get_decrypted_access_token(settings: IntegrationSettings) -> str:
        return TokenCipherInstance.decrypt(settings.microsoft_access_token_encrypted)

    @staticmethod
    def get_decrypted_refresh_token(settings: IntegrationSettings) -> str:
        return TokenCipherInstance.decrypt(settings.microsoft_refresh_token_encrypted)

    @classmethod
    @transaction.atomic
    def ensure_active_access_token(cls, settings: IntegrationSettings) -> str:
        if not settings.microsoft_connected:
            return ""

        if not settings.microsoft_token_expires_at or settings.microsoft_token_expires_at > timezone.now() + timedelta(minutes=1):
            return cls.get_decrypted_access_token(settings)

        refresh_token = cls.get_decrypted_refresh_token(settings)
        if not refresh_token:
            return cls.get_decrypted_access_token(settings)

        refreshed = MicrosoftOAuthServiceInstance.refresh_access_token(refresh_token=refresh_token)
        settings.microsoft_access_token_encrypted = TokenCipherInstance.encrypt(refreshed.get("access_token"))
        settings.microsoft_refresh_token_encrypted = TokenCipherInstance.encrypt(refreshed.get("refresh_token", refresh_token))
        settings.microsoft_token_expires_at = MicrosoftOAuthServiceInstance.token_expiry(refreshed.get("expires_in", 3600))
        settings.save(
            update_fields=[
                "microsoft_access_token_encrypted",
                "microsoft_refresh_token_encrypted",
                "microsoft_token_expires_at",
                "updated_at",
            ]
        )
        return TokenCipherInstance.decrypt(settings.microsoft_access_token_encrypted)


IntegrationServiceInstance = IntegrationService()
