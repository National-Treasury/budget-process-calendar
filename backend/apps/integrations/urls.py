from django.urls import path

from apps.integrations.views import (
    ICSFeedView,
    IntegrationSettingsView,
    MicrosoftConnectView,
    MicrosoftDisconnectView,
    PublicICSFeedView,
)


urlpatterns = [
    path("integrations/settings", IntegrationSettingsView.as_view(), name="integrations-settings"),
    path("integrations/ics", ICSFeedView.as_view(), name="integrations-ics"),
    path("integrations/ics/public", PublicICSFeedView.as_view(), name="integrations-ics-public"),
    path("integrations/microsoft/connect", MicrosoftConnectView.as_view(), name="integrations-microsoft-connect"),
    path("integrations/microsoft/disconnect", MicrosoftDisconnectView.as_view(), name="integrations-microsoft-disconnect"),
]
