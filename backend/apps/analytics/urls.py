from django.urls import path

from apps.analytics.views import (
    AnalyticsCompletionRateView,
    AnalyticsOverdueRateView,
    AnalyticsTrendsView,
    DashboardCompletionRateView,
    DashboardTrendsView,
)


urlpatterns = [
    path("dashboard/trends", DashboardTrendsView.as_view(), name="dashboard-trends"),
    path("dashboard/completion-rate", DashboardCompletionRateView.as_view(), name="dashboard-completion-rate"),
    path("analytics/trends", AnalyticsTrendsView.as_view(), name="analytics-trends"),
    path("analytics/completion-rate", AnalyticsCompletionRateView.as_view(), name="analytics-completion-rate"),
    path("analytics/overdue-rate", AnalyticsOverdueRateView.as_view(), name="analytics-overdue-rate"),
]
