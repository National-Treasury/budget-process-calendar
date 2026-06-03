from django.urls import path

from apps.notifications.views import (
    NotificationListView,
    NotificationDeleteView,
    NotificationMarkAllReadView,
    NotificationMarkReadView,
    NotificationPreferencesView,
    NotificationSchedulerRunView,
    WebhookDeleteView,
    WebhookListCreateView,
    WebhookTestView,
)


urlpatterns = [
    path("notifications", NotificationListView.as_view(), name="notifications-list"),
    path("notification-preferences", NotificationPreferencesView.as_view(), name="notification-preferences"),
    path("notifications/read-all", NotificationMarkAllReadView.as_view(), name="notifications-read-all"),
    path("notifications/<int:pk>/read", NotificationMarkReadView.as_view(), name="notifications-read-one"),
    path("notifications/<int:pk>", NotificationDeleteView.as_view(), name="notifications-delete-one"),
    path("notifications/scheduler/run", NotificationSchedulerRunView.as_view(), name="notification-scheduler-run"),
    path("webhooks", WebhookListCreateView.as_view(), name="webhook-list-create"),
    path("webhooks/<int:pk>", WebhookDeleteView.as_view(), name="webhook-delete"),
    path("webhooks/test", WebhookTestView.as_view(), name="webhook-test"),
]
