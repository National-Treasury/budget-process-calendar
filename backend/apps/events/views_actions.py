from rest_framework import status
from rest_framework.decorators import api_view, permission_classes

from apps.common.api_response import fail, ok
from apps.common.permissions import IsCalendarAdmin, IsSuperAdmin
from apps.events.serializers_actions import (
    BulkShiftDatesRequestSerializer,
    BulkUpdateFieldsRequestSerializer,
    DuplicationExecuteRequestSerializer,
    DuplicationPreviewRequestSerializer,
)
from apps.events.services.year_duplication_service import DuplicationValidationError, YearDuplicationServiceInstance
from apps.events.services.bulk_adjustment_service import BulkAdjustmentServiceInstance


@api_view(["POST"])
@permission_classes([IsCalendarAdmin])
def duplication_preview(request, target_year_id):
    serializer = DuplicationPreviewRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    try:
        job = YearDuplicationServiceInstance.preview_duplication(
            source_year_id=serializer.validated_data["source_financial_year_id"],
            target_year_id=target_year_id,
            actor=request.user,
        )
    except DuplicationValidationError as error:
        return fail("DUPLICATION_PREVIEW_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)

    return ok(
        {
            "job_id": job.id,
            "summary": job.preview_payload.get("summary", {}),
            "items": job.preview_payload.get("items", []),
        }
    )


@api_view(["POST"])
@permission_classes([IsCalendarAdmin])
def duplication_execute(request, target_year_id):
    serializer = DuplicationExecuteRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    try:
        job = YearDuplicationServiceInstance.execute_duplication(
            source_year_id=serializer.validated_data["source_financial_year_id"],
            target_year_id=target_year_id,
            preview_job_id=serializer.validated_data.get("preview_job_id"),
            actor=request.user,
        )
    except DuplicationValidationError as error:
        return fail("DUPLICATION_EXECUTE_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)

    return ok(
        {
            "job_id": job.id,
            "status": job.status,
            "summary": job.result_payload.get("summary", {}),
            "items": job.result_payload.get("items", []),
        }
    )


@api_view(["POST"])
@permission_classes([IsSuperAdmin])
def bulk_shift_dates(request):
    serializer = BulkShiftDatesRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    result = BulkAdjustmentServiceInstance.bulk_shift_dates(
        event_ids=serializer.validated_data["event_ids"],
        shift_days=serializer.validated_data["shift_days"],
        actor=request.user,
    )
    return ok(result)


@api_view(["PATCH"])
@permission_classes([IsSuperAdmin])
def bulk_update_fields(request):
    serializer = BulkUpdateFieldsRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    result = BulkAdjustmentServiceInstance.bulk_update_fields(
        event_ids=serializer.validated_data["event_ids"],
        updates=serializer.validated_data["updates"],
        actor=request.user,
    )
    return ok(result)
