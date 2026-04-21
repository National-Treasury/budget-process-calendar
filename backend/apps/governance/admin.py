from django.contrib import admin

from apps.governance.models import ApprovalRequest


@admin.register(ApprovalRequest)
class ApprovalRequestAdmin(admin.ModelAdmin):
    list_display = ["id", "approval_type", "status", "requested_by", "assigned_approver", "created_at", "decided_at"]
    list_filter = ["approval_type", "status", "created_at"]
    search_fields = ["change_summary", "requested_by__email", "assigned_approver__email"]
