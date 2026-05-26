import secrets
import string

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from apps.common.api_response import ok
from apps.common.pagination import StandardPagination
from apps.common.permissions import IsSuperAdmin, IsUserDirectoryReader, get_assigned_process_type_ids

from .models import User

from apps.notifications.services.notification_service import NotificationServiceInstance

from .serializers import (
    ChangePasswordSerializer,
    ContactUserSerializer,
    ForgotPasswordSerializer,
    LoginSerializer,
    UserCreateSerializer,
    UserSerializer,
    UserUpdateSerializer,
)


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = LoginSerializer


class RefreshView(TokenRefreshView):
    permission_classes = [AllowAny]


class MeView(APIView):
    def get(self, request):
        return ok(UserSerializer(request.user).data)


class ContactUserListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        queryset = User.objects.filter(is_active=True, show_external_contact=True).order_by("first_name", "last_name", "email", "id")
        return ok(ContactUserSerializer(queryset, many=True).data)


class UserListView(APIView):
    permission_classes = [IsSuperAdmin]

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsUserDirectoryReader()]
        return super().get_permissions()

    def get(self, request):
        queryset = User.objects.filter(is_active=True).prefetch_related("assigned_process_types")
        q = (request.query_params.get("q") or "").strip()
        role = (request.query_params.get("role") or "").strip().upper()
        ordering = (request.query_params.get("ordering") or "email").strip()

        if q:
            queryset = queryset.filter(
                Q(email__icontains=q)
                | Q(first_name__icontains=q)
                | Q(last_name__icontains=q)
                | Q(role__icontains=q)
            )

        valid_roles = {choice[0] for choice in User.ROLE_CHOICES}
        if role and role in valid_roles:
            queryset = queryset.filter(role=role)

        allowed_ordering = {
            "email",
            "-email",
            "first_name",
            "-first_name",
            "last_name",
            "-last_name",
            "role",
            "-role",
            "created_at",
            "-created_at",
        }
        if ordering not in allowed_ordering:
            ordering = "email"

        queryset = queryset.order_by(ordering, "id")
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = UserSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    def post(self, request):
        data = request.data.copy()
        if request.user.role == "PROCESS_ADMIN":
            if data.get("role") not in ["EDITOR", "VIEWER"]:
                data["role"] = "EDITOR"
            _set_assigned_process_types(data, _filter_assigned_process_types(_get_assigned_process_types(data), request.user))

        serializer = UserCreateSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        default_password = _generate_default_password()
        try:
            user = _create_or_reactivate_user(serializer.validated_data, default_password=default_password)
        except IntegrityError as exc:
            raise ValidationError({"email": "A user with this email already exists."}) from exc
        user.must_change_password = True
        user.save(update_fields=["must_change_password", "updated_at"])
        password_email_sent = _send_default_password_email(
            recipient=user.email,
            default_password=default_password,
            requested_by=request.user.email,
        )
        return ok(
            {
                "user": UserSerializer(user).data,
                "password_email_sent": password_email_sent,
            },
            status=201,
        )


def _create_or_reactivate_user(validated_data: dict, *, default_password: str) -> User:
    data = dict(validated_data)
    assigned_process_types = data.pop("assigned_process_types", [])
    email = User.objects.normalize_email(str(data["email"]).strip())

    with transaction.atomic():
        existing_user = User.objects.select_for_update().filter(email__iexact=email).first()

        if existing_user and existing_user.is_active:
            raise ValidationError({"email": "A user with this email already exists."})

        if not existing_user:
            return UserCreateSerializer().create({**data, "email": email, "assigned_process_types": assigned_process_types, "password": default_password})

        existing_user.email = email
        existing_user.first_name = data.get("first_name", "")
        existing_user.last_name = data.get("last_name", "")
        existing_user.role = data.get("role", "VIEWER")
        existing_user.show_external_contact = data.get("show_external_contact", False)
        existing_user.is_active = True
        existing_user.set_password(default_password)
        existing_user.save(update_fields=["email", "first_name", "last_name", "role", "show_external_contact", "is_active", "password", "updated_at"])
        existing_user.assigned_process_types.set(assigned_process_types)
        return existing_user


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = User.objects.filter(email__iexact=email, is_active=True).first()

        if user:
            default_password = _generate_default_password()
            user.set_password(default_password)
            user.must_change_password = True
            user.save(update_fields=["password", "must_change_password", "updated_at"])
            _send_default_password_email(
                recipient=user.email,
                default_password=default_password,
                requested_by="password reset",
            )

        return ok({"sent": True})


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        current_password = serializer.validated_data.get("current_password", "")
        if not request.user.must_change_password and not request.user.check_password(current_password):
            raise ValidationError({"current_password": "Current password is incorrect."})

        request.user.set_password(serializer.validated_data["new_password"])
        request.user.must_change_password = False
        request.user.save(update_fields=["password", "must_change_password", "updated_at"])
        return ok(UserSerializer(request.user).data)


def _generate_default_password(length: int = 14) -> str:
    alphabet = string.ascii_letters + string.digits
    while True:
        password = "".join(secrets.choice(alphabet) for _ in range(length))
        if (
            any(char.islower() for char in password)
            and any(char.isupper() for char in password)
            and any(char.isdigit() for char in password)
        ):
            return password


def _send_default_password_email(*, recipient: str, default_password: str, requested_by: str) -> bool:
    return NotificationServiceInstance._send_templated_email(  # noqa: SLF001
        recipient=recipient,
        template_type="DEFAULT_PASSWORD",
        context={
            "login_url": getattr(settings, "APP_LOGIN_URL", "http://localhost:5173/login"),
            "recipient_email": recipient,
            "default_password": default_password,
            "requested_by": requested_by,
        },
    )


class UserDetailView(APIView):
    permission_classes = [IsSuperAdmin]

    def patch(self, request, pk: int):
        user = get_object_or_404(User, pk=pk, is_active=True)

        data = request.data.copy()
        if request.user.role == "PROCESS_ADMIN":
            if data.get("role") and data.get("role") not in ["EDITOR", "VIEWER"]:
                data["role"] = "EDITOR"
            if "assigned_process_types" in data:
                _set_assigned_process_types(data, _filter_assigned_process_types(_get_assigned_process_types(data), request.user))

        serializer = UserUpdateSerializer(user, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return ok(UserSerializer(user).data)

    def delete(self, request, pk: int):
        user = get_object_or_404(User, pk=pk, is_active=True)
        if user.id == request.user.id:
            raise ValidationError({"detail": "You cannot delete your own account."})

        user.is_active = False
        user.save(update_fields=["is_active", "updated_at"])
        return ok({"deleted": True})


def _filter_assigned_process_types(process_type_ids: list, actor) -> list[str]:
    allowed_ids = {str(process_type_id) for process_type_id in get_assigned_process_type_ids(actor)}
    return [str(process_type_id) for process_type_id in process_type_ids if str(process_type_id) in allowed_ids]


def _get_assigned_process_types(data) -> list:
    if hasattr(data, "getlist"):
        return data.getlist("assigned_process_types")
    value = data.get("assigned_process_types", [])
    if value is None:
        return []
    if isinstance(value, list):
        return value
    return [value]


def _set_assigned_process_types(data, process_type_ids: list[str]) -> None:
    if hasattr(data, "setlist"):
        data.setlist("assigned_process_types", process_type_ids)
        return
    data["assigned_process_types"] = process_type_ids
