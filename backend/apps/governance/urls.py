from django.urls import path

from apps.governance.views import (
    approval_approve,
    approval_cancel,
    approval_detail,
    approval_reject,
    approvals_collection,
)


urlpatterns = [
    path("approvals", approvals_collection, name="approvals-collection"),
    path("approvals/<int:pk>", approval_detail, name="approval-detail"),
    path("approvals/<int:pk>/approve", approval_approve, name="approval-approve"),
    path("approvals/<int:pk>/reject", approval_reject, name="approval-reject"),
    path("approvals/<int:pk>/cancel", approval_cancel, name="approval-cancel"),
]
