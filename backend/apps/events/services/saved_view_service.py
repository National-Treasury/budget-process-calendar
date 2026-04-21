from __future__ import annotations

from django.db import IntegrityError

from apps.events.models import SavedView
from apps.events.serializers_actions import EventSearchQuerySerializer


class SavedViewValidationError(ValueError):
    pass


class SavedViewService:
    @staticmethod
    def _to_json_safe_value(value):
        if hasattr(value, "isoformat"):
            return value.isoformat()
        if isinstance(value, dict):
            return {key: SavedViewService._to_json_safe_value(item) for key, item in value.items()}
        if isinstance(value, list):
            return [SavedViewService._to_json_safe_value(item) for item in value]
        return value

    @classmethod
    def _to_json_safe_filters(cls, filters: dict):
        return {key: cls._to_json_safe_value(value) for key, value in filters.items()}

    @staticmethod
    def list_for_user(user):
        return SavedView.objects.filter(user=user).order_by("-created_at")

    @staticmethod
    def validate_filters(filters: dict):
        serializer = EventSearchQuerySerializer(data=filters)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    @classmethod
    def create_for_user(cls, *, name: str, filters: dict, user):
        normalized_filters = cls.validate_filters(filters)
        serializable_filters = cls._to_json_safe_filters(normalized_filters)
        try:
            return SavedView.objects.create(
                name=name.strip(),
                filters=serializable_filters,
                user=user,
            )
        except IntegrityError as error:
            raise SavedViewValidationError("A saved view with this name already exists.") from error

    @staticmethod
    def delete_for_user(*, saved_view_id: int, user) -> bool:
        deleted, _ = SavedView.objects.filter(id=saved_view_id, user=user).delete()
        return deleted > 0


SavedViewServiceInstance = SavedViewService()
