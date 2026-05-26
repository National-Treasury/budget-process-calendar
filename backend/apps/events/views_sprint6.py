from __future__ import annotations

from datetime import timedelta

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny

from apps.audits.services import create_audit_log
from apps.common.api_response import fail, ok
from apps.common.pagination import StandardPagination
from apps.common.permissions import (
    IsEditorOrAbove,
    IsViewerOrAbove,
    ensure_process_admin_can_access_process_type,
    get_assigned_process_type_ids,
    is_process_admin_scoped,
)
from apps.events.models import CalendarEvent, EventHistory
from apps.events.serializers import CalendarEventSerializer, EventHistorySerializer
from apps.events.serializers_actions import (
    EventInlineUpdateSerializer,
    EventMoveRequestSerializer,
    EventSearchQuerySerializer,
    SavedViewSerializer,
)
from apps.events.services.saved_view_service import SavedViewServiceInstance, SavedViewValidationError
from apps.events.services.search_service import EventSearchServiceInstance, SearchValidationError
from apps.events.services.workflow_service import WorkflowService, WorkflowValidationError
from apps.notifications.services.webhook_service import WebhookServiceInstance


@api_view(["GET"])
@permission_classes([AllowAny])
def event_search(request):
    serializer = EventSearchQuerySerializer(data=request.query_params)
    serializer.is_valid(raise_exception=True)

    filters = dict(serializer.validated_data)
    if not getattr(request.user, "is_authenticated", False):
        filters["process_category"] = "external"
        filters.pop("process_owner", None)

    try:
        queryset = EventSearchServiceInstance.search_events(filters)
    except SearchValidationError as error:
        return fail("EVENT_SEARCH_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)
    if is_process_admin_scoped(request.user):
        queryset = queryset.filter(process_type_id__in=get_assigned_process_type_ids(request.user))

    paginator = StandardPagination()
    page = paginator.paginate_queryset(queryset, request)
    output = CalendarEventSerializer(page, many=True, context={"request": request}).data
    return paginator.get_paginated_response(output)


@api_view(["GET", "POST"])
@permission_classes([IsViewerOrAbove])
def saved_views(request):
    if request.method == "GET":
        views = SavedViewServiceInstance.list_for_user(request.user)
        return ok(SavedViewSerializer(views, many=True).data)

    serializer = SavedViewSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)

    try:
        saved_view = SavedViewServiceInstance.create_for_user(
            name=serializer.validated_data["name"],
            filters=serializer.validated_data["filters"],
            user=request.user,
        )
    except SavedViewValidationError as error:
        return fail("SAVED_VIEW_CREATE_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)

    return ok(SavedViewSerializer(saved_view).data, status=status.HTTP_201_CREATED)


@api_view(["DELETE"])
@permission_classes([IsViewerOrAbove])
def saved_view_delete(request, pk: int):
    deleted = SavedViewServiceInstance.delete_for_user(saved_view_id=pk, user=request.user)
    if not deleted:
        return fail("SAVED_VIEW_NOT_FOUND", "Saved view not found.", status=status.HTTP_404_NOT_FOUND)
    return ok({"deleted": True})


@api_view(["PATCH"])
@permission_classes([IsEditorOrAbove])
def move_event(request, pk: int):
    serializer = EventMoveRequestSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)

    event = get_object_or_404(
        CalendarEvent.objects.select_related(
            "financial_year",
            "process_type",
            "process_owner",
            "recurring_event",
            "source_event",
            "duplicated_from_financial_year",
            "status_changed_by",
            "created_by",
            "updated_by",
        ),
        pk=pk,
    )
    ensure_process_admin_can_access_process_type(request.user, event.process_type_id)

    try:
        WorkflowService.validate_event_editable(event, request.user)
    except WorkflowValidationError as error:
        return fail("EVENT_MOVE_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)

    previous_start = event.start_date
    previous_end = event.end_date
    new_start = serializer.validated_data["start_date"]
    if event.end_date:
        duration_days = (event.end_date - event.start_date).days
        new_end = new_start + timedelta(days=duration_days)
    else:
        new_end = None

    event.start_date = new_start
    event.end_date = new_end
    event.updated_by = request.user
    event.save(update_fields=["start_date", "end_date", "updated_by", "updated_at"])

    create_audit_log(
        request.user,
        "UPDATE",
        event,
        metadata={
            "mode": "drag_move",
            "from_start_date": previous_start.isoformat(),
            "to_start_date": new_start.isoformat(),
            "from_end_date": previous_end.isoformat() if previous_end else None,
            "to_end_date": new_end.isoformat() if new_end else None,
        },
    )
    try:
        WebhookServiceInstance.trigger_event(
            event_type="event.moved",
            payload={
                "event_id": event.id,
                "title": event.title,
                "from_start_date": previous_start.isoformat() if previous_start else None,
                "to_start_date": new_start.isoformat(),
                "from_end_date": previous_end.isoformat() if previous_end else None,
                "to_end_date": new_end.isoformat() if new_end else None,
            },
        )
    except Exception:  # noqa: BLE001
        pass
    return ok(CalendarEventSerializer(event).data)


@api_view(["PATCH"])
@permission_classes([IsEditorOrAbove])
def inline_edit_event(request, pk: int):
    event = get_object_or_404(
        CalendarEvent.objects.select_related(
            "financial_year",
            "process_type",
            "process_owner",
            "recurring_event",
            "source_event",
            "duplicated_from_financial_year",
            "status_changed_by",
            "created_by",
            "updated_by",
        ),
        pk=pk,
    )
    ensure_process_admin_can_access_process_type(request.user, event.process_type_id)
    serializer = EventInlineUpdateSerializer(instance=event, data=request.data, partial=True, context={"request": request})
    serializer.is_valid(raise_exception=True)

    previous_status = event.status

    try:
        WorkflowService.validate_event_editable(event, request.user)
        next_process_type = serializer.validated_data.get("process_type")
        if next_process_type:
            ensure_process_admin_can_access_process_type(request.user, next_process_type)
        next_status = serializer.validated_data.get("status")
        if next_status:
            WorkflowService.validate_status_transition(event, next_status, request.user)
    except WorkflowValidationError as error:
        return fail("EVENT_INLINE_EDIT_FAILED", str(error), status=status.HTTP_400_BAD_REQUEST)

    updated_fields = list(serializer.validated_data.keys())
    for field, value in serializer.validated_data.items():
        if field == "process_owner":
            event.process_owner_id = value
            continue
        if field == "process_type":
            event.process_type_id = value
            continue
        setattr(event, field, value)

    if "status" in serializer.validated_data and serializer.validated_data["status"] != previous_status:
        event.status_changed_at = timezone.now()
        event.status_changed_by = request.user
        updated_fields.extend(["status_changed_at", "status_changed_by"])

    event.updated_by = request.user
    updated_fields.append("updated_by")
    event.save(update_fields=sorted(set(updated_fields + ["updated_at"])))

    create_audit_log(
        request.user,
        "UPDATE",
        event,
        metadata={
            "mode": "inline_edit",
            "updated_fields": sorted(serializer.validated_data.keys()),
        },
    )
    try:
        WebhookServiceInstance.trigger_event(
            event_type="event.inline_updated",
            payload={
                "event_id": event.id,
                "title": event.title,
                "status": event.status,
                "updated_fields": sorted(serializer.validated_data.keys()),
            },
        )
    except Exception:  # noqa: BLE001
        pass
    return ok(CalendarEventSerializer(event).data)


@api_view(["GET"])
@permission_classes([IsViewerOrAbove])
def event_history(request, pk: int):
    history = EventHistory.objects.select_related("changed_by").filter(event_id_snapshot=pk).order_by("-created_at", "-id")
    return ok(EventHistorySerializer(history, many=True).data)
