from rest_framework import serializers

from apps.calendar_master.models import FinancialYear


class FinancialYearActionResponseSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialYear
        fields = [
            "id",
            "name",
            "is_locked",
            "locked_at",
            "locked_by",
            "is_archived",
            "archived_at",
            "archived_by",
        ]
