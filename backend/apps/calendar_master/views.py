from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from django.db.models import ProtectedError

from apps.audits.services import create_audit_log
from apps.common.permissions import IsCalendarAdmin, IsViewerOrReadOnly, get_assigned_process_type_ids, is_process_admin_scoped
from apps.calendar_master.services.holiday_service import calculate_observed_date

from .models import FinancialYear, Holiday, ProcessOwner, ProcessType
from .serializers import (
    FinancialYearSerializer,
    HolidaySerializer,
    ProcessOwnerSerializer,
    ProcessTypeSerializer,
)


class AdminWriteMixin:
    def get_permissions(self):
        if self.action in ["list", "retrieve"]:
            return [IsViewerOrReadOnly()]
        return [IsCalendarAdmin()]

    def perform_create(self, serializer):
        obj = serializer.save()
        create_audit_log(self.request.user, "CREATE", obj)

    def perform_update(self, serializer):
        obj = serializer.save()
        create_audit_log(self.request.user, "UPDATE", obj)

    def perform_destroy(self, instance):
        create_audit_log(self.request.user, "DELETE", instance)
        instance.delete()


class FinancialYearViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    queryset = FinancialYear.objects.all()
    serializer_class = FinancialYearSerializer
    ordering_fields = ["name", "start_date", "end_date", "is_active", "is_locked", "is_archived", "created_at", "updated_at"]

    def perform_update(self, serializer):
        if serializer.instance.is_locked or serializer.instance.is_archived:
            raise ValidationError({"detail": "Locked or archived financial years cannot be edited directly."})
        return super().perform_update(serializer)

    def perform_destroy(self, instance):
        if instance.is_locked or instance.is_archived:
            raise ValidationError({"detail": "Locked or archived financial years cannot be deleted."})
        return super().perform_destroy(instance)


class ProcessTypeViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    queryset = ProcessType.objects.all()
    serializer_class = ProcessTypeSerializer
    ordering_fields = ["name", "description", "color", "is_active", "created_at", "updated_at"]

    def get_queryset(self):
        queryset = super().get_queryset()
        if is_process_admin_scoped(self.request.user):
            return queryset.filter(id__in=get_assigned_process_type_ids(self.request.user))
        return queryset

    def perform_destroy(self, instance):
        linked_events = instance.events.count()
        if linked_events > 0:
            raise ValidationError(
                {
                    "detail": (
                        f"This process type is linked to {linked_events} event(s) and cannot be deleted. "
                        "Set it to inactive instead."
                    )
                }
            )
        try:
            return super().perform_destroy(instance)
        except ProtectedError:
            raise ValidationError({"detail": "This process type is in use and cannot be deleted. Set it to inactive instead."})


class ProcessOwnerViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    queryset = ProcessOwner.objects.prefetch_related("process_types").all()
    serializer_class = ProcessOwnerSerializer
    ordering_fields = ["name", "cd", "division", "is_active", "created_at", "updated_at"]

    def get_queryset(self):
        queryset = super().get_queryset()
        if is_process_admin_scoped(self.request.user):
            return queryset.filter(process_types__in=get_assigned_process_type_ids(self.request.user)).distinct()
        return queryset


class HolidayViewSet(AdminWriteMixin, viewsets.ModelViewSet):
    queryset = Holiday.objects.select_related("financial_year").all()
    serializer_class = HolidaySerializer
    ordering_fields = ["name", "date", "observed_date", "financial_year__name", "is_public_holiday", "created_at", "updated_at"]

    def perform_create(self, serializer):
        observed_date = calculate_observed_date(
            serializer.validated_data["date"],
            serializer.validated_data.get("is_public_holiday", True),
            serializer.validated_data.get("observed_date"),
        )
        obj = serializer.save(observed_date=observed_date)
        create_audit_log(self.request.user, "CREATE", obj)

    def perform_update(self, serializer):
        observed_date = calculate_observed_date(
            serializer.validated_data.get("date", serializer.instance.date),
            serializer.validated_data.get("is_public_holiday", serializer.instance.is_public_holiday),
            serializer.validated_data.get("observed_date"),
        )
        obj = serializer.save(observed_date=observed_date)
        create_audit_log(self.request.user, "UPDATE", obj)
