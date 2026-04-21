from __future__ import annotations

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes

from apps.common.api_response import fail, ok
from apps.common.pagination import StandardPagination
from apps.common.permissions import IsCalendarAdmin, IsViewerOrAbove
from apps.governance.models import ApprovalRequest
from apps.governance.serializers import (
    ApprovalCreateSerializer,
    ApprovalDecisionSerializer,
    ApprovalRejectSerializer,
    ApprovalRequestSerializer,
)
from apps.governance.services.approval_service import ApprovalServiceInstance, ApprovalValidationError


def _approval_queryset_for_user(user):
    queryset = ApprovalRequest.objects.select_related(
        "requested_by",
        "assigned_approver",
        "related_event",
        "related_financial_year",
        "decided_by",
    )
    if user.role in {"SUPER_ADMIN", "CALENDAR_ADMIN"}:
        return queryset
    return queryset.filter(requested_by=user)


@api_view(["GET", "POST"])
@permission_classes([IsViewerOrAbove])
def approvals_collection(request):
    if request.method == "POST":
        serializer = ApprovalCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            approval_request = ApprovalServiceInstance.submit_approval_request(
                payload=serializer.validated_data,
                user=request.user,
            )
        except ApprovalValidationError as error:
            return fail("APPROVAL_SUBMIT_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)
        return ok(ApprovalRequestSerializer(approval_request).data, status=status.HTTP_201_CREATED)

    queryset = _approval_queryset_for_user(request.user)
    status_filter = request.query_params.get("status")
    approval_type = request.query_params.get("approval_type")
    requester = request.query_params.get("requester")
    assigned_approver = request.query_params.get("assigned_approver")

    if status_filter:
        queryset = queryset.filter(status=status_filter)
    if approval_type:
        queryset = queryset.filter(approval_type=approval_type)
    if requester:
        queryset = queryset.filter(requested_by_id=requester)
    if assigned_approver:
        queryset = queryset.filter(assigned_approver_id=assigned_approver)

    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request)
    output = ApprovalRequestSerializer(page, many=True).data
    return paginator.get_paginated_response(output)


@api_view(["GET"])
@permission_classes([IsViewerOrAbove])
def approval_detail(request, pk: int):
    approval_request = get_object_or_404(
        ApprovalRequest.objects.select_related(
            "requested_by",
            "assigned_approver",
            "related_event",
            "related_financial_year",
            "decided_by",
        ),
        pk=pk,
    )
    if request.user.role not in {"SUPER_ADMIN", "CALENDAR_ADMIN"}:
        if approval_request.requested_by_id != request.user.id:
            return fail("APPROVAL_FORBIDDEN", "You do not have permission to view this approval request.", status=403)

    return ok(ApprovalRequestSerializer(approval_request).data)


@api_view(["POST"])
@permission_classes([IsCalendarAdmin])
def approval_approve(request, pk: int):
    serializer = ApprovalDecisionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        approval_request, execution_result = ApprovalServiceInstance.approve_request(
            request_id=pk,
            approver=request.user,
            notes=serializer.validated_data.get("decision_notes"),
        )
    except ApprovalRequest.DoesNotExist:
        return fail("APPROVAL_NOT_FOUND", "Approval request not found.", status=404)
    except ApprovalValidationError as error:
        return fail("APPROVAL_APPROVE_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)

    return ok(
        {
            "approval": ApprovalRequestSerializer(approval_request).data,
            "execution_result": execution_result,
        }
    )


@api_view(["POST"])
@permission_classes([IsCalendarAdmin])
def approval_reject(request, pk: int):
    serializer = ApprovalRejectSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        approval_request = ApprovalServiceInstance.reject_request(
            request_id=pk,
            approver=request.user,
            notes=serializer.validated_data["decision_notes"],
        )
    except ApprovalRequest.DoesNotExist:
        return fail("APPROVAL_NOT_FOUND", "Approval request not found.", status=404)
    except ApprovalValidationError as error:
        return fail("APPROVAL_REJECT_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)
    return ok(ApprovalRequestSerializer(approval_request).data)


@api_view(["POST"])
@permission_classes([IsViewerOrAbove])
def approval_cancel(request, pk: int):
    try:
        approval_request = ApprovalServiceInstance.cancel_request(request_id=pk, user=request.user)
    except ApprovalRequest.DoesNotExist:
        return fail("APPROVAL_NOT_FOUND", "Approval request not found.", status=404)
    except ApprovalValidationError as error:
        return fail("APPROVAL_CANCEL_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)
    return ok(ApprovalRequestSerializer(approval_request).data)
