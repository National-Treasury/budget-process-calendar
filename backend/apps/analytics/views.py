from rest_framework.views import APIView

from apps.analytics.services.analytics_service import AnalyticsServiceInstance
from apps.common.api_response import ok
from apps.common.permissions import IsViewerOrAbove


class AnalyticsBaseView(APIView):
    permission_classes = [IsViewerOrAbove]

    def _common_filters(self, request):
        return {
            "financial_year_id": request.query_params.get("financial_year"),
            "process_type_id": request.query_params.get("process_type"),
            "process_owner_id": request.query_params.get("process_owner"),
        }


class DashboardTrendsView(AnalyticsBaseView):
    def get(self, request):
        data = AnalyticsServiceInstance.get_trends(**self._common_filters(request))
        return ok(data)


class DashboardCompletionRateView(AnalyticsBaseView):
    def get(self, request):
        data = AnalyticsServiceInstance.get_completion_rate(
            **self._common_filters(request),
            group_by=request.query_params.get("group_by", "process_type"),
        )
        return ok(data)


class AnalyticsTrendsView(AnalyticsBaseView):
    def get(self, request):
        data = AnalyticsServiceInstance.get_trends(**self._common_filters(request))
        return ok(data)


class AnalyticsCompletionRateView(AnalyticsBaseView):
    def get(self, request):
        data = AnalyticsServiceInstance.get_completion_rate(
            **self._common_filters(request),
            group_by=request.query_params.get("group_by", "process_type"),
        )
        return ok(data)


class AnalyticsOverdueRateView(AnalyticsBaseView):
    def get(self, request):
        data = AnalyticsServiceInstance.get_overdue_rate(**self._common_filters(request))
        return ok(data)
