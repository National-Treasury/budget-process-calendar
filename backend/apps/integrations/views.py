from __future__ import annotations

from django.http import HttpResponse
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from apps.audits.services import create_audit_log
from apps.common.api_response import fail, ok
from apps.common.permissions import IsViewerOrAbove
from apps.integrations.serializers import (
    IntegrationSettingsSerializer,
    IntegrationSettingsUpdateSerializer,
    MicrosoftConnectSerializer,
)
from apps.integrations.services.ics_service import ICSServiceInstance
from apps.integrations.services.integration_service import IntegrationServiceInstance
from apps.integrations.services.microsoft_oauth_service import MicrosoftOAuthError
from apps.integrations.services.outlook_service import OutlookServiceInstance
from apps.notifications.services.notification_service import NotificationServiceInstance


class IntegrationSettingsView(APIView):
    permission_classes = [IsViewerOrAbove]

    def get(self, request):
        settings = IntegrationServiceInstance.get_or_create_settings(request.user)
        return ok(IntegrationSettingsSerializer(settings, context={"request": request}).data)

    def patch(self, request):
        settings = IntegrationServiceInstance.get_or_create_settings(request.user)
        serializer = IntegrationSettingsUpdateSerializer(
            data=request.data,
            context={"settings": settings},
        )
        serializer.is_valid(raise_exception=True)
        settings = IntegrationServiceInstance.update_settings(
            user=request.user,
            teams_notifications_enabled=serializer.validated_data.get("teams_notifications_enabled"),
            teams_webhook_url=serializer.validated_data.get("teams_webhook_url"),
            regenerate_ics_token=serializer.validated_data.get("regenerate_ics_token", False),
        )
        create_audit_log(request.user, "UPDATE", settings, metadata={"mode": "integration_settings_update"})
        return ok(IntegrationSettingsSerializer(settings, context={"request": request}).data)


class MicrosoftConnectView(APIView):
    permission_classes = [IsViewerOrAbove]

    def post(self, request):
        serializer = MicrosoftConnectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            settings = IntegrationServiceInstance.connect_microsoft(
                user=request.user,
                authorization_code=serializer.validated_data.get("authorization_code"),
                redirect_uri=serializer.validated_data.get("redirect_uri"),
            )
        except MicrosoftOAuthError as error:
            return fail("MICROSOFT_CONNECT_FAILED", str(error), status=400)

        create_audit_log(request.user, "UPDATE", settings, metadata={"mode": "microsoft_connect"})
        try:
            OutlookServiceInstance.sync_user_calendar(user=request.user)
        except Exception:  # noqa: BLE001
            pass
        try:
            NotificationServiceInstance.notify_integration_status(
                user=request.user,
                provider="Microsoft Outlook",
                action="connected",
                message="Your Microsoft account was connected successfully.",
                account_email=settings.microsoft_account_email or "",
            )
        except Exception:  # noqa: BLE001
            pass
        return ok(IntegrationSettingsSerializer(settings, context={"request": request}).data)


class MicrosoftDisconnectView(APIView):
    permission_classes = [IsViewerOrAbove]

    def post(self, request):
        settings = IntegrationServiceInstance.disconnect_microsoft(user=request.user)
        create_audit_log(request.user, "UPDATE", settings, metadata={"mode": "microsoft_disconnect"})
        try:
            NotificationServiceInstance.notify_integration_status(
                user=request.user,
                provider="Microsoft Outlook",
                action="disconnected",
                message="Your Microsoft account was disconnected.",
                account_email="",
            )
        except Exception:  # noqa: BLE001
            pass
        return ok(IntegrationSettingsSerializer(settings, context={"request": request}).data)


class MicrosoftSyncView(APIView):
    permission_classes = [IsViewerOrAbove]

    def post(self, request):
        settings = IntegrationServiceInstance.get_or_create_settings(request.user)
        if not settings.microsoft_connected:
            return fail("MICROSOFT_NOT_CONNECTED", "Microsoft Outlook is not connected.", status=400)
        try:
            sync_result = OutlookServiceInstance.sync_user_calendar(user=request.user)
        except Exception as error:  # noqa: BLE001
            return fail("MICROSOFT_SYNC_FAILED", str(error), status=400)

        create_audit_log(request.user, "UPDATE", settings, metadata={"mode": "microsoft_sync", "result": sync_result})
        return ok(IntegrationSettingsSerializer(settings, context={"request": request}).data)


class ICSFeedView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        token = (request.query_params.get("token") or "").strip()
        settings = IntegrationServiceInstance.get_by_ics_token(token)
        if not settings:
            return HttpResponse("Invalid ICS token.", status=403, content_type="text/plain; charset=utf-8")

        feed = ICSServiceInstance.generate_user_calendar_feed(user=settings.user)
        response = HttpResponse(feed, content_type="text/calendar; charset=utf-8")
        response["Content-Disposition"] = 'inline; filename="budget-process-calendar.ics"'
        return response


class PublicICSFeedView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        feed = ICSServiceInstance.generate_public_calendar_feed()
        response = HttpResponse(feed, content_type="text/calendar; charset=utf-8")
        response["Content-Disposition"] = 'inline; filename="budget-process-calendar-public.ics"'
        return response
