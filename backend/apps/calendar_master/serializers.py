from rest_framework import serializers

from apps.notifications.services.notification_service import NotificationServiceInstance
from apps.calendar_master.services.process_owner_user_matching import (
    normalize_owner_user_name,
    split_owner_name_into_user_names,
)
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


class ProcessOwnerSerializer(serializers.ModelSerializer):
    process_type_names = serializers.SerializerMethodField()
    responsible_user_names = serializers.SerializerMethodField()

    class Meta:
        model = ProcessOwner
        fields = [
            "id",
            "name",
            "cd",
            "division",
            "process_types",
            "process_type_names",
            "responsible_users",
            "responsible_user_names",
            "is_active",
            "created_at",
            "updated_at",
        ]
        extra_kwargs = {
            "is_active": {"required": False, "default": True},
        }

    def get_process_type_names(self, obj):
        return [process_type.name for process_type in obj.process_types.all()]

    def get_responsible_user_names(self, obj):
        linked_user_names = [user.get_full_name().strip() or user.email for user in obj.responsible_users.all()]
        owner_name_parts = split_owner_name_into_user_names(obj.name)
        has_multiple_owner_name_parts = len(owner_name_parts) > 1

        if not owner_name_parts:
            return linked_user_names
        if not linked_user_names:
            return owner_name_parts
        if not has_multiple_owner_name_parts:
            return linked_user_names

        linked_by_normalized_name = {
            normalize_owner_user_name(user_name).lower(): user_name
            for user_name in linked_user_names
            if normalize_owner_user_name(user_name)
        }

        resolved_names: list[str] = []
        seen_names: set[str] = set()

        for owner_name_part in owner_name_parts:
            resolved_name = linked_by_normalized_name.get(
                normalize_owner_user_name(owner_name_part).lower(),
                owner_name_part,
            )
            normalized_resolved_name = normalize_owner_user_name(resolved_name).lower()
            if not normalized_resolved_name or normalized_resolved_name in seen_names:
                continue
            seen_names.add(normalized_resolved_name)
            resolved_names.append(resolved_name)

        for linked_user_name in linked_user_names:
            normalized_linked_user_name = normalize_owner_user_name(linked_user_name).lower()
            if not normalized_linked_user_name or normalized_linked_user_name in seen_names:
                continue
            seen_names.add(normalized_linked_user_name)
            resolved_names.append(linked_user_name)

        return resolved_names

    @staticmethod
    def _ensure_notification_defaults(*, responsible_users, process_types) -> None:
        process_type_ids = {process_type.id for process_type in process_types if getattr(process_type, "id", None)}
        for user in responsible_users:
            NotificationServiceInstance.ensure_process_types_enabled_for_user(user=user, process_type_ids=process_type_ids)

    def create(self, validated_data):
        process_types = list(validated_data.pop("process_types", []))
        responsible_users = list(validated_data.pop("responsible_users", []))
        process_owner = super().create(validated_data)
        if process_types:
            process_owner.process_types.set(process_types)
        if responsible_users:
            process_owner.responsible_users.set(responsible_users)
            self._ensure_notification_defaults(responsible_users=responsible_users, process_types=process_types)
        return process_owner

    def update(self, instance, validated_data):
        process_types = validated_data.pop("process_types", None)
        responsible_users = validated_data.pop("responsible_users", None)
        process_owner = super().update(instance, validated_data)

        effective_process_types = list(process_owner.process_types.all())
        if process_types is not None:
            process_owner.process_types.set(process_types)
            effective_process_types = list(process_types)
        effective_responsible_users = list(process_owner.responsible_users.all())
        if responsible_users is not None:
            process_owner.responsible_users.set(responsible_users)
            effective_responsible_users = list(responsible_users)
        if effective_responsible_users and effective_process_types:
            self._ensure_notification_defaults(
                responsible_users=effective_responsible_users,
                process_types=effective_process_types,
            )
        return process_owner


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
