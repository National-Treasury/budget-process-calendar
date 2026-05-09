from rest_framework import status
from rest_framework.decorators import api_view, permission_classes

from apps.common.api_response import fail, ok
from apps.common.permissions import IsCalendarAdmin, IsEditorOrAbove
from apps.events.serializers_actions import (
    BulkShiftDatesRequestSerializer,
    BulkUpdateFieldsRequestSerializer,
    DuplicationExecuteRequestSerializer,
    DuplicationPreviewRequestSerializer,
)
from apps.events.services.year_duplication_service import DuplicationValidationError, YearDuplicationServiceInstance
from apps.events.services.bulk_adjustment_service import BulkAdjustmentServiceInstance
from apps.events.services.bulk_upload_service import import_budget_workbook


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
@permission_classes([IsEditorOrAbove])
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
@permission_classes([IsEditorOrAbove])
def bulk_update_fields(request):
    serializer = BulkUpdateFieldsRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    result = BulkAdjustmentServiceInstance.bulk_update_fields(
        event_ids=serializer.validated_data["event_ids"],
        updates=serializer.validated_data["updates"],
        actor=request.user,
    )
    return ok(result)


@api_view(["POST"])
@permission_classes([IsCalendarAdmin])
def bulk_upload_budget_workbook(request):
    workbook_file = request.FILES.get("file")
    if workbook_file is None:
        return fail("BULK_UPLOAD_INVALID", "Please attach an Excel file using the 'file' field.", status=status.HTTP_400_BAD_REQUEST)

    financial_year = str(request.data.get("financial_year") or request.data.get("unallocated_financial_year") or "").strip()
    if not financial_year:
        return fail(
            "BULK_UPLOAD_INVALID",
            "Financial year is required.",
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        result = import_budget_workbook(
            file_obj=workbook_file,
            actor=request.user,
            unallocated_financial_year=financial_year,
        )
    except ValueError as error:
        return fail("BULK_UPLOAD_INVALID", str(error), status=status.HTTP_400_BAD_REQUEST)
    except Exception as error:  # noqa: BLE001
        return fail("BULK_UPLOAD_FAILED", f"Bulk upload failed: {error}", status=status.HTTP_400_BAD_REQUEST)

    return ok(result, status=status.HTTP_201_CREATED)
