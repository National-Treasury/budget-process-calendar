from rest_framework.permissions import BasePermission, SAFE_METHODS
from rest_framework.exceptions import PermissionDenied


class HasPlatformRole(BasePermission):
    allowed_roles = []

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role in self.allowed_roles)


class IsSuperAdmin(HasPlatformRole):
    allowed_roles = ["SUPER_ADMIN"]


class IsCalendarAdmin(HasPlatformRole):
    allowed_roles = ["SUPER_ADMIN", "CALENDAR_ADMIN"]


class IsProcessAdmin(HasPlatformRole):
    allowed_roles = ["SUPER_ADMIN", "PROCESS_ADMIN"]


class IsUserDirectoryReader(HasPlatformRole):
    allowed_roles = ["SUPER_ADMIN", "CALENDAR_ADMIN", "PROCESS_ADMIN"]


class IsEditorOrAbove(HasPlatformRole):
    allowed_roles = ["SUPER_ADMIN", "CALENDAR_ADMIN", "PROCESS_ADMIN", "EDITOR"]


class IsViewerOrAbove(HasPlatformRole):
    allowed_roles = ["SUPER_ADMIN", "CALENDAR_ADMIN", "PROCESS_ADMIN", "EDITOR", "VIEWER"]


class IsViewerOrReadOnly(BasePermission):
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(user and user.is_authenticated and user.role in ["SUPER_ADMIN", "CALENDAR_ADMIN", "PROCESS_ADMIN", "EDITOR", "VIEWER"])


def get_assigned_process_type_ids(user) -> set[int]:
    if not user or not getattr(user, "is_authenticated", False):
        return set()
    return set(user.assigned_process_types.values_list("id", flat=True))


def is_process_admin_scoped(user) -> bool:
    return bool(user and getattr(user, "role", "") == "PROCESS_ADMIN")


def ensure_process_admin_can_access_process_type(user, process_type_id: int | None):
    if not is_process_admin_scoped(user):
        return
    assigned_ids = get_assigned_process_type_ids(user)
    if not process_type_id or process_type_id not in assigned_ids:
        raise PermissionDenied("You can only access records for your assigned process types.")
