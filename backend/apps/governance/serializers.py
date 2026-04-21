from rest_framework import serializers

from apps.governance.models import ApprovalRequest


class ApprovalRequestSerializer(serializers.ModelSerializer):
    requested_by_email = serializers.CharField(source="requested_by.email", read_only=True)
    assigned_approver_email = serializers.CharField(source="assigned_approver.email", read_only=True)
    decided_by_email = serializers.CharField(source="decided_by.email", read_only=True)
    related_event_title = serializers.CharField(source="related_event.title", read_only=True)
    related_financial_year_name = serializers.CharField(source="related_financial_year.name", read_only=True)

    class Meta:
        model = ApprovalRequest
        fields = [
            "id",
            "approval_type",
            "status",
            "requested_by",
            "requested_by_email",
            "assigned_approver",
            "assigned_approver_email",
            "related_event",
            "related_event_title",
            "related_financial_year",
            "related_financial_year_name",
            "change_summary",
            "requested_payload",
            "decision_notes",
            "decided_at",
            "decided_by",
            "decided_by_email",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "requested_by",
            "decision_notes",
            "decided_at",
            "decided_by",
            "created_at",
            "updated_at",
        ]


class ApprovalCreateSerializer(serializers.Serializer):
    approval_type = serializers.ChoiceField(choices=ApprovalRequest.APPROVAL_TYPE_CHOICES)
    assigned_approver_id = serializers.IntegerField(required=False, min_value=1)
    related_event_id = serializers.IntegerField(required=False, min_value=1)
    related_financial_year_id = serializers.IntegerField(required=False, min_value=1)
    change_summary = serializers.CharField()
    requested_payload = serializers.JSONField(required=False, default=dict)

    def validate(self, attrs):
        approval_type = attrs["approval_type"]

        if approval_type in {"event_update", "event_delete"} and not attrs.get("related_event_id"):
            raise serializers.ValidationError({"related_event_id": "This field is required for event approvals."})
        if approval_type in {"financial_year_unlock", "financial_year_unarchive"} and not attrs.get("related_financial_year_id"):
            raise serializers.ValidationError({"related_financial_year_id": "This field is required for financial year approvals."})
        if approval_type == "bulk_status_override":
            payload = attrs.get("requested_payload", {})
            if not payload.get("event_ids") or not payload.get("status"):
                raise serializers.ValidationError({"requested_payload": "Bulk override requires event_ids and status."})
        return attrs


class ApprovalDecisionSerializer(serializers.Serializer):
    decision_notes = serializers.CharField(required=False, allow_blank=True)


class ApprovalRejectSerializer(serializers.Serializer):
    decision_notes = serializers.CharField(required=True, allow_blank=False)
