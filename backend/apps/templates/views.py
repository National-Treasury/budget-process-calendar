from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes

from apps.audits.services import create_audit_log
from apps.calendar_master.models import FinancialYear
from apps.common.api_response import fail, ok
from apps.common.permissions import IsCalendarAdmin, IsEditorOrAbove, IsViewerOrAbove
from apps.templates.models import EventTemplate
from apps.templates.serializers import EventTemplateSerializer, TemplateApplySerializer
from apps.templates.services.template_service import TemplateServiceInstance, TemplateValidationError


class EventTemplateViewSet(viewsets.ModelViewSet):
    queryset = EventTemplate.objects.select_related("default_process_type", "default_process_owner", "created_by", "updated_by")
    serializer_class = EventTemplateSerializer
    search_fields = ["name", "title_template", "description"]
    ordering_fields = ["name", "created_at", "updated_at"]

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [IsViewerOrAbove()]
        return [IsCalendarAdmin()]

    def perform_create(self, serializer):
        template = serializer.save()
        create_audit_log(self.request.user, "CREATE", template)

    def perform_update(self, serializer):
        template = serializer.save()
        create_audit_log(self.request.user, "UPDATE", template)

    def perform_destroy(self, instance):
        create_audit_log(self.request.user, "DELETE", instance)
        instance.delete()


@api_view(["POST"])
@permission_classes([IsEditorOrAbove])
def apply_template(request, pk: int):
    template = get_object_or_404(
        EventTemplate.objects.select_related("default_process_type", "default_process_owner"),
        pk=pk,
    )
    serializer = TemplateApplySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    financial_year = get_object_or_404(FinancialYear, pk=serializer.validated_data["financial_year_id"])

    try:
        result = TemplateServiceInstance.apply_template(
            template=template,
            anchor_date=serializer.validated_data["anchor_date"],
            financial_year=financial_year,
            overrides=serializer.validated_data.get("overrides", {}),
            count=serializer.validated_data.get("count", 1),
            user=request.user,
        )
    except TemplateValidationError as error:
        return fail("TEMPLATE_APPLY_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)

    return ok(result, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsEditorOrAbove])
def preview_template(request, pk: int):
    template = get_object_or_404(
        EventTemplate.objects.select_related("default_process_type", "default_process_owner"),
        pk=pk,
    )
    serializer = TemplateApplySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    financial_year = get_object_or_404(FinancialYear, pk=serializer.validated_data["financial_year_id"])

    try:
        preview = TemplateServiceInstance.preview_template_application(
            template=template,
            anchor_date=serializer.validated_data["anchor_date"],
            financial_year=financial_year,
            overrides=serializer.validated_data.get("overrides", {}),
            count=serializer.validated_data.get("count", 1),
        )
    except TemplateValidationError as error:
        return fail("TEMPLATE_PREVIEW_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)
    return ok(preview)
