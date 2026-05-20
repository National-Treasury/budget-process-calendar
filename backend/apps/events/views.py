from rest_framework import status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.generics import DestroyAPIView, ListCreateAPIView
from rest_framework.views import APIView
from django.utils import timezone
from django.shortcuts import get_object_or_404
from django.db import IntegrityError

from apps.audits.services import create_audit_log
from apps.common.api_response import ok
from apps.common.permissions import (
    IsEditorOrAbove,
    IsSuperAdmin,
    IsViewerOrAbove,
    IsViewerOrReadOnly,
    ensure_process_admin_can_access_process_type,
    get_assigned_process_type_ids,
    is_process_admin_scoped,
)
from apps.events.filters import CalendarEventFilter
from apps.events.models import CalendarEvent, RecurringEvent
from apps.events.serializers import (
    BulkCreateEventsSerializer,
    BulkDeleteEventsSerializer,
    BulkUpdateEventsSerializer,
    CalendarEventSerializer,
    RecurringEventBaseSerializer,
    RecurringEventSerializer,
)
from apps.events.services.bulk_service import bulk_create_events, bulk_delete_events, bulk_update_events
from apps.events.services.duplication_service import duplicate_event
from apps.events.services.recurrence_service import create_recurring_event
from apps.events.services.workflow_service import WorkflowService, WorkflowValidationError
from apps.notifications.services.webhook_service import WebhookServiceInstance


class CalendarEventViewSet(viewsets.ModelViewSet):
    queryset = CalendarEvent.objects.select_related(
        "financial_year",
        "process_type",
        "process_owner",
        "recurring_event",
        "source_event",
        "duplicated_from_financial_year",
        "status_changed_by",
        "created_by",
        "updated_by",
    ).all()
    serializer_class = CalendarEventSerializer
    filterset_class = CalendarEventFilter
    search_fields = ["title", "description"]
    ordering_fields = ["start_date", "end_date", "title", "created_at"]

    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [IsViewerOrReadOnly()]
        return [IsEditorOrAbove()]

    def get_queryset(self):
        queryset = super().get_queryset()
        if is_process_admin_scoped(self.request.user):
            return queryset.filter(process_type_id__in=get_assigned_process_type_ids(self.request.user))
        return queryset

    def perform_create(self, serializer):
        process_type = serializer.validated_data.get("process_type")
        ensure_process_admin_can_access_process_type(self.request.user, getattr(process_type, "id", None))
        try:
            WorkflowService.validate_financial_year_writable(serializer.validated_data["financial_year"])
        except WorkflowValidationError as error:
            raise ValidationError({"financial_year": str(error)})
        obj = serializer.save()
        create_audit_log(self.request.user, "CREATE", obj)
        try:
            WebhookServiceInstance.trigger_event(
                event_type="event.created",
                payload={
                    "event_id": obj.id,
                    "title": obj.title,
                    "status": obj.status,
                    "start_date": obj.start_date.isoformat() if obj.start_date else None,
                    "end_date": obj.end_date.isoformat() if obj.end_date else None,
                    "is_unallocated": obj.is_unallocated,
                    "summary_item": obj.summary_item,
                    "reminder_priority": obj.reminder_priority,
                },
            )
        except Exception:  # noqa: BLE001
            pass

    def perform_update(self, serializer):
        instance = serializer.instance
        previous_status = instance.status
        ensure_process_admin_can_access_process_type(self.request.user, instance.process_type_id)
        new_process_type = serializer.validated_data.get("process_type", instance.process_type)
        ensure_process_admin_can_access_process_type(self.request.user, getattr(new_process_type, "id", None))
        new_financial_year = serializer.validated_data.get("financial_year", instance.financial_year)
        new_status = serializer.validated_data.get("status", instance.status)
        try:
            WorkflowService.validate_event_editable(instance, self.request.user)
            WorkflowService.validate_financial_year_writable(new_financial_year)
            WorkflowService.validate_status_transition(instance, new_status, self.request.user)
        except WorkflowValidationError as error:
            raise ValidationError({"detail": str(error)})

        obj = serializer.save()
        if new_status != previous_status:
            obj.status_changed_by = self.request.user
            obj.status_changed_at = timezone.now()
            obj.save(update_fields=["status_changed_by", "status_changed_at", "updated_at"])
        create_audit_log(self.request.user, "UPDATE", obj)
        try:
            WebhookServiceInstance.trigger_event(
                event_type="event.updated",
                payload={
                    "event_id": obj.id,
                    "title": obj.title,
                    "status": obj.status,
                    "start_date": obj.start_date.isoformat() if obj.start_date else None,
                    "end_date": obj.end_date.isoformat() if obj.end_date else None,
                    "is_unallocated": obj.is_unallocated,
                    "summary_item": obj.summary_item,
                    "reminder_priority": obj.reminder_priority,
                },
            )
        except Exception:  # noqa: BLE001
            pass

    def perform_destroy(self, instance):
        ensure_process_admin_can_access_process_type(self.request.user, instance.process_type_id)
        try:
            WorkflowService.validate_event_editable(instance, self.request.user)
        except WorkflowValidationError as error:
            raise ValidationError({"detail": str(error)})
        create_audit_log(self.request.user, "DELETE", instance)
        try:
            WebhookServiceInstance.trigger_event(
                event_type="event.deleted",
                payload={
                    "event_id": instance.id,
                    "title": instance.title,
                    "status": instance.status,
                },
            )
        except Exception:  # noqa: BLE001
            pass
        instance._history_changed_by = self.request.user
        instance.delete()


class EventBulkCreateView(APIView):
    permission_classes = [IsEditorOrAbove]

    def post(self, request):
        serializer = BulkCreateEventsSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        try:
            events = bulk_create_events(events_data=serializer.validated_data["events"], actor=request.user)
        except WorkflowValidationError as error:
            raise ValidationError({"detail": str(error)})
        return ok({"created_count": len(events)}, status=status.HTTP_201_CREATED)


class EventBulkUpdateView(APIView):
    permission_classes = [IsEditorOrAbove]

    def patch(self, request):
        serializer = BulkUpdateEventsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        event_ids = serializer.validated_data["event_ids"]
        updates = {
            key: value
            for key, value in serializer.validated_data.items()
            if key in {"status", "reminder_days", "reminder_priority"}
        }
        try:
            updated_count = bulk_update_events(event_ids=event_ids, actor=request.user, **updates)
        except WorkflowValidationError as error:
            raise ValidationError({"detail": str(error)})
        return ok({"updated_count": updated_count})


class EventBulkDeleteView(APIView):
    permission_classes = [IsEditorOrAbove]

    def delete(self, request):
        serializer = BulkDeleteEventsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = bulk_delete_events(event_ids=serializer.validated_data["event_ids"], actor=request.user)
        return ok(result)


class EventDuplicateView(APIView):
    permission_classes = [IsEditorOrAbove]

    def post(self, request, pk: int):
        event = get_object_or_404(CalendarEvent.objects.select_related("financial_year", "process_type", "process_owner"), pk=pk)
        ensure_process_admin_can_access_process_type(request.user, event.process_type_id)
        try:
            duplicated = duplicate_event(event=event, actor=request.user)
        except WorkflowValidationError as error:
            raise ValidationError({"detail": str(error)})
        create_audit_log(request.user, "CREATE", duplicated, metadata={"mode": "duplicate", "source_event_id": event.id})
        try:
            WebhookServiceInstance.trigger_event(
                event_type="event.duplicated",
                payload={
                    "event_id": duplicated.id,
                    "source_event_id": event.id,
                    "title": duplicated.title,
                    "status": duplicated.status,
                },
            )
        except Exception:  # noqa: BLE001
            pass
        return ok(CalendarEventSerializer(duplicated).data, status=status.HTTP_201_CREATED)


class RecurringEventListCreateView(ListCreateAPIView):
    queryset = RecurringEvent.objects.select_related("base_event").prefetch_related("generated_events")

    def get_queryset(self):
        queryset = super().get_queryset()
        if is_process_admin_scoped(self.request.user):
            return queryset.filter(base_event__process_type_id__in=get_assigned_process_type_ids(self.request.user))
        return queryset

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsViewerOrAbove()]
        return [IsEditorOrAbove()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return RecurringEventBaseSerializer
        return RecurringEventSerializer

    def list(self, request, *args, **kwargs):
        serializer = RecurringEventSerializer(self.get_queryset(), many=True)
        return ok(serializer.data)

    def create(self, request, *args, **kwargs):
        serializer = RecurringEventBaseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ensure_process_admin_can_access_process_type(request.user, serializer.validated_data["base_event"].process_type_id)
        try:
            recurring_event, generated_events = create_recurring_event(actor=request.user, **serializer.validated_data)
        except WorkflowValidationError as error:
            raise ValidationError({"detail": str(error)})
        except IntegrityError:
            raise ValidationError({"base_event": "A recurring rule already exists for this base event."})
        create_audit_log(request.user, "CREATE", recurring_event, metadata={"generated_instances_count": len(generated_events)})
        output = RecurringEventSerializer(recurring_event).data
        return ok(output, status=status.HTTP_201_CREATED)


class RecurringEventDeleteView(DestroyAPIView):
    queryset = RecurringEvent.objects.select_related("base_event").prefetch_related("generated_events")
    permission_classes = [IsEditorOrAbove]

    def get_queryset(self):
        queryset = super().get_queryset()
        if is_process_admin_scoped(self.request.user):
            return queryset.filter(base_event__process_type_id__in=get_assigned_process_type_ids(self.request.user))
        return queryset

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        create_audit_log(request.user, "DELETE", instance, metadata={"generated_instances_count": instance.generated_events.count()})
        self.perform_destroy(instance)
        return ok({"deleted": True})
