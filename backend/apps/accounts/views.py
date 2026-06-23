import secrets
import string
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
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
    RegisterSerializer,
    ResendVerificationCodeSerializer,
    VerifyEmailCodeSerializer,
    UserCreateSerializer,
    UserSerializer,
    UserUpdateSerializer,
)


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = LoginSerializer


class RefreshView(TokenRefreshView):
    permission_classes = [AllowAny]


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        email = User.objects.normalize_email_address(validated["email"])
        verification_code = _generate_verification_code()
        expires_at = timezone.now() + timedelta(minutes=15)

        with transaction.atomic():
            existing_user = User.objects.select_for_update().filter(email__iexact=email).first()
            if existing_user and existing_user.is_active:
                raise ValidationError({"email": "A user with this email already exists."})

            if existing_user:
                existing_user.first_name = validated["first_name"]
                existing_user.last_name = validated.get("last_name", "")
                existing_user.role = "VIEWER"
                existing_user.show_external_contact = False
                existing_user.show_technical_contact = False
                existing_user.is_active = False
                existing_user.is_email_verified = False
                existing_user.email_verification_code = verification_code
                existing_user.email_verification_code_expires_at = expires_at
                existing_user.email_verification_sent_at = timezone.now()
                existing_user.email_verification_attempts = 0
                existing_user.must_change_password = False
                existing_user.set_password(validated["password"])
                existing_user.save(
                    update_fields=[
                        "first_name",
                        "last_name",
                        "role",
                        "show_external_contact",
                        "show_technical_contact",
                        "is_active",
                        "is_email_verified",
                        "email_verification_code",
                        "email_verification_code_expires_at",
                        "email_verification_sent_at",
                        "email_verification_attempts",
                        "must_change_password",
                        "password",
                        "updated_at",
                    ]
                )
                existing_user.assigned_process_types.clear()
                user = existing_user
            else:
                user = User.objects.create_user(
                    email=email,
                    password=validated["password"],
                    first_name=validated["first_name"],
                    last_name=validated.get("last_name", ""),
                    role="VIEWER",
                    show_external_contact=False,
                    show_technical_contact=False,
                    is_active=False,
                    is_email_verified=False,
                    email_verification_code=verification_code,
                    email_verification_code_expires_at=expires_at,
                    email_verification_sent_at=timezone.now(),
                    email_verification_attempts=0,
                )

        _send_verification_code_email(recipient=user.email, verification_code=verification_code, first_name=user.first_name)
        preferences = NotificationServiceInstance.get_or_create_preferences(user=user)
        wants_notifications = validated.get("receive_notifications", True)
        preferences.email_enabled = wants_notifications
        preferences.in_app_enabled = wants_notifications
        preferences.save(update_fields=["email_enabled", "in_app_enabled", "updated_at"])
        return ok(
            {
                "email": user.email,
                "sent": True,
                "receive_notifications": validated.get("receive_notifications", True),
            },
            status=201,
        )


class VerifyEmailCodeView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyEmailCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        code = serializer.validated_data["code"]
        user = User.objects.filter(email__iexact=email).first()

        if not user:
            raise ValidationError({"detail": "Registration not found for this email."})
        if user.is_email_verified:
            return ok(_build_auth_response(user))
        if not user.has_active_verification_code:
            raise ValidationError({"detail": "Verification code has expired. Request a new code."})

        user.email_verification_attempts += 1
        if user.email_verification_attempts > 5:
            user.email_verification_code = ""
            user.email_verification_code_expires_at = None
            user.save(update_fields=["email_verification_attempts", "email_verification_code", "email_verification_code_expires_at", "updated_at"])
            raise ValidationError({"detail": "Too many incorrect attempts. Request a new verification code."})

        if user.email_verification_code != code:
            user.save(update_fields=["email_verification_attempts", "updated_at"])
            raise ValidationError({"detail": "Verification code is incorrect."})

        user.is_email_verified = True
        user.is_active = True
        user.email_verification_code = ""
        user.email_verification_code_expires_at = None
        user.email_verification_sent_at = None
        user.email_verification_attempts = 0
        user.save(
            update_fields=[
                "is_email_verified",
                "is_active",
                "email_verification_code",
                "email_verification_code_expires_at",
                "email_verification_sent_at",
                "email_verification_attempts",
                "updated_at",
            ]
        )
        NotificationServiceInstance.get_or_create_preferences(user=user)
        return ok(_build_auth_response(user))


class ResendVerificationCodeView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResendVerificationCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = User.objects.filter(email__iexact=email).first()

        if not user or user.is_email_verified:
            return ok({"sent": True})

        verification_code = _generate_verification_code()
        user.email_verification_code = verification_code
        user.email_verification_code_expires_at = timezone.now() + timedelta(minutes=15)
        user.email_verification_sent_at = timezone.now()
        user.email_verification_attempts = 0
        user.save(
            update_fields=[
                "email_verification_code",
                "email_verification_code_expires_at",
                "email_verification_sent_at",
                "email_verification_attempts",
                "updated_at",
            ]
        )
        _send_verification_code_email(recipient=user.email, verification_code=verification_code, first_name=user.first_name)
        return ok({"sent": True})


class MeView(APIView):
    def get(self, request):
        return ok(UserSerializer(request.user).data)


class ContactUserListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        queryset = User.objects.filter(is_active=True, show_external_contact=True).order_by("first_name", "last_name", "email", "id")
        return ok(ContactUserSerializer(queryset, many=True).data)


class TechnicalContactUserListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        queryset = User.objects.filter(is_active=True, show_technical_contact=True).order_by("first_name", "last_name", "email", "id")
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
    email = User.objects.normalize_email_address(data["email"])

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
        existing_user.show_technical_contact = data.get("show_technical_contact", False)
        existing_user.is_active = True
        existing_user.is_email_verified = True
        existing_user.email_verification_code = ""
        existing_user.email_verification_code_expires_at = None
        existing_user.email_verification_sent_at = None
        existing_user.email_verification_attempts = 0
        existing_user.set_password(default_password)
        existing_user.save(
            update_fields=[
                "email",
                "first_name",
                "last_name",
                "role",
                "show_external_contact",
                "show_technical_contact",
                "is_active",
                "is_email_verified",
                "email_verification_code",
                "email_verification_code_expires_at",
                "email_verification_sent_at",
                "email_verification_attempts",
                "password",
                "updated_at",
            ]
        )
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


def _generate_verification_code(length: int = 6) -> str:
    return "".join(secrets.choice(string.digits) for _ in range(length))


def _build_auth_response(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSerializer(user).data,
    }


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


def _send_verification_code_email(*, recipient: str, verification_code: str, first_name: str) -> bool:
    return NotificationServiceInstance._send_templated_email(  # noqa: SLF001
        recipient=recipient,
        template_type="EMAIL_VERIFICATION_CODE",
        context={
            "recipient_email": recipient,
            "first_name": first_name,
            "verification_code": verification_code,
            "verify_url": getattr(settings, "APP_LOGIN_URL", "http://localhost:5173/login").replace("/login", "/verify-email"),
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
