from rest_framework import serializers

from apps.accounts.models import User
from .models import FinancialYear, Holiday, ProcessOwner, ProcessType


class FinancialYearSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialYear
        fields = "__all__"

    def validate_name(self, value):
        import re
        # Remove any variations of "FY" and strip whitespace
        val = value.replace("FY", "").replace("fy", "").replace("Fy", "").strip()
        if not re.match(r"^\d{4}/\d{2}$", val):
            raise serializers.ValidationError("Financial year name must be in the format YYYY/YY (e.g. 2026/27).")
        return val

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({"end_date": "End date cannot be before start date."})
        return attrs


class ProcessTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProcessType
        fields = "__all__"


class ResponsibleUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "role"]


class ProcessOwnerSerializer(serializers.ModelSerializer):
    process_type_names = serializers.SerializerMethodField()
    responsible_users = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_active=True),
        many=True,
        required=False,
    )
    responsible_users_details = ResponsibleUserSerializer(source="responsible_users", many=True, read_only=True)

    class Meta:
        model = ProcessOwner
        fields = [
            "id",
            "name",
            "email",
            "cd",
            "division",
            "process_types",
            "process_type_names",
            "is_active",
            "responsible_users",
            "responsible_users_details",
            "created_at",
            "updated_at",
        ]

    def get_process_type_names(self, obj):
        return [process_type.name for process_type in obj.process_types.all()]


class HolidaySerializer(serializers.ModelSerializer):
    financial_year_name = serializers.CharField(source="financial_year.name", read_only=True)

    class Meta:
        model = Holiday
        fields = [
            "id",
            "name",
            "date",
            "observed_date",
            "financial_year",
            "financial_year_name",
            "is_public_holiday",
            "created_at",
            "updated_at",
        ]
