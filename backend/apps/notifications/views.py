from django.shortcuts import get_object_or_404
from rest_framework.views import APIView

from apps.audits.services import create_audit_log
from apps.common.api_response import fail, ok
from apps.common.pagination import StandardPagination
from apps.common.permissions import IsCalendarAdmin, IsViewerOrAbove
from apps.notifications.models import WebhookSubscription
from apps.notifications.serializers import (
    NotificationItemSerializer,
    NotificationPreferencesSerializer,
    WebhookSubscriptionSerializer,
    WebhookTestRequestSerializer,
)
from apps.notifications.services.notification_service import NotificationServiceInstance
from apps.notifications.services.webhook_service import WebhookServiceInstance, WebhookValidationError


class WebhookListCreateView(APIView):
    permission_classes = [IsCalendarAdmin]

    def get(self, request):
        queryset = WebhookSubscription.objects.order_by("-created_at")
        return ok(WebhookSubscriptionSerializer(queryset, many=True).data)

    def post(self, request):
        serializer = WebhookSubscriptionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            WebhookServiceInstance.validate_event_types(serializer.validated_data["event_types"])
        except WebhookValidationError as error:
            return fail("WEBHOOK_VALIDATION_FAILED", str(error))
        webhook = serializer.save(created_by=request.user)
        create_audit_log(request.user, "CREATE", webhook)
        return ok(WebhookSubscriptionSerializer(webhook).data, status=201)


class WebhookDeleteView(APIView):
    permission_classes = [IsCalendarAdmin]

    def delete(self, request, pk: int):
        webhook = get_object_or_404(WebhookSubscription, pk=pk)
        create_audit_log(request.user, "DELETE", webhook)
        webhook.delete()
        return ok({"deleted": True})


class WebhookTestView(APIView):
    permission_classes = [IsCalendarAdmin]

    def post(self, request):
        serializer = WebhookTestRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        webhook = get_object_or_404(WebhookSubscription, pk=serializer.validated_data["webhook_id"])

        try:
            result = WebhookServiceInstance.test_webhook(
                webhook=webhook,
                payload=serializer.validated_data.get("payload"),
                event_type=serializer.validated_data.get("event_type"),
            )
        except WebhookValidationError as error:
            return fail("WEBHOOK_TEST_FAILED", str(error))

        create_audit_log(request.user, "UPDATE", webhook, metadata={"mode": "webhook_test"})
        return ok(result)


class NotificationSchedulerRunView(APIView):
    permission_classes = [IsCalendarAdmin]

    def post(self, request):
        summary = NotificationServiceInstance.dispatch_scheduled_notifications()
        return ok(summary)


class NotificationListView(APIView):
    permission_classes = [IsViewerOrAbove]

    def get(self, request):
        queryset = NotificationServiceInstance.list_in_app_notifications(user=request.user)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request)
        response = paginator.get_paginated_response(NotificationItemSerializer(page, many=True).data)
        response.data["data"]["unread_count"] = NotificationServiceInstance.count_unread_in_app_notifications(user=request.user)
        return response


class NotificationPreferencesView(APIView):
    permission_classes = [IsViewerOrAbove]

    def get(self, request):
        preferences = NotificationServiceInstance.get_or_create_preferences(user=request.user)
        return ok(NotificationPreferencesSerializer(preferences).data)

    def patch(self, request):
        preferences = NotificationServiceInstance.get_or_create_preferences(user=request.user)
        serializer = NotificationPreferencesSerializer(preferences, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return ok(serializer.data)


class NotificationMarkReadView(APIView):
    permission_classes = [IsViewerOrAbove]

    def patch(self, request, pk: int):
        notification = NotificationServiceInstance.mark_notification_read(user=request.user, notification_id=pk)
        if not notification:
            return fail("NOTIFICATION_NOT_FOUND", "Notification not found.", status=404)
        return ok(NotificationItemSerializer(notification).data)


class NotificationDeleteView(APIView):
    permission_classes = [IsViewerOrAbove]

    def delete(self, request, pk: int):
        deleted = NotificationServiceInstance.delete_notification(user=request.user, notification_id=pk)
        if not deleted:
            return fail("NOTIFICATION_NOT_FOUND", "Notification not found.", status=404)
        return ok({"deleted": True})


class NotificationMarkAllReadView(APIView):
    permission_classes = [IsViewerOrAbove]

    def post(self, request):
        marked_count = NotificationServiceInstance.mark_all_notifications_read(user=request.user)
        return ok({"marked_count": marked_count})
