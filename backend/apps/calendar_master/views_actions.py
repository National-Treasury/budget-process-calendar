from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes

from apps.audits.services import create_audit_log
from apps.calendar_master.models import FinancialYear
from apps.calendar_master.serializers_actions import FinancialYearActionResponseSerializer
from apps.common.api_response import ok
from apps.common.permissions import IsCalendarAdmin


@api_view(["POST"])
@permission_classes([IsCalendarAdmin])
def lock_financial_year(request, pk):
    financial_year = get_object_or_404(FinancialYear, pk=pk)
    if not financial_year.is_locked:
        financial_year.is_locked = True
        financial_year.locked_at = timezone.now()
        financial_year.locked_by = request.user
        financial_year.save(update_fields=["is_locked", "locked_at", "locked_by", "updated_at"])
    create_audit_log(request.user, "UPDATE", financial_year, metadata={"mode": "financial_year_lock"})
    return ok(FinancialYearActionResponseSerializer(financial_year).data)


@api_view(["POST"])
@permission_classes([IsCalendarAdmin])
def unlock_financial_year(request, pk):
    financial_year = get_object_or_404(FinancialYear, pk=pk)
    if financial_year.is_locked:
        financial_year.is_locked = False
        financial_year.locked_at = None
        financial_year.locked_by = None
        financial_year.save(update_fields=["is_locked", "locked_at", "locked_by", "updated_at"])
    create_audit_log(request.user, "UPDATE", financial_year, metadata={"mode": "financial_year_unlock"})
    return ok(FinancialYearActionResponseSerializer(financial_year).data)


@api_view(["POST"])
@permission_classes([IsCalendarAdmin])
def archive_financial_year(request, pk):
    financial_year = get_object_or_404(FinancialYear, pk=pk)
    if not financial_year.is_archived:
        financial_year.is_archived = True
        financial_year.archived_at = timezone.now()
        financial_year.archived_by = request.user
        financial_year.save(update_fields=["is_archived", "archived_at", "archived_by", "updated_at"])
    create_audit_log(request.user, "UPDATE", financial_year, metadata={"mode": "financial_year_archive"})
    return ok(FinancialYearActionResponseSerializer(financial_year).data)


@api_view(["POST"])
@permission_classes([IsCalendarAdmin])
def unarchive_financial_year(request, pk):
    financial_year = get_object_or_404(FinancialYear, pk=pk)
    if financial_year.is_archived:
        financial_year.is_archived = False
        financial_year.archived_at = None
        financial_year.archived_by = None
        financial_year.save(update_fields=["is_archived", "archived_at", "archived_by", "updated_at"])
    create_audit_log(request.user, "UPDATE", financial_year, metadata={"mode": "financial_year_unarchive"})
    return ok(FinancialYearActionResponseSerializer(financial_year).data)
