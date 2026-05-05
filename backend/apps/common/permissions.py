from rest_framework.permissions import BasePermission, SAFE_METHODS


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
