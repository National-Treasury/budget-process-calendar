from ipaddress import ip_address, ip_network
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from django.conf import settings
from django.core import signing
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from apps.common.api_response import ok
from apps.common.pagination import StandardPagination
from apps.common.permissions import IsProcessAdmin, IsSuperAdmin

from .models import User

from apps.notifications.services.notification_service import NotificationServiceInstance

from .serializers import LoginSerializer, UserCreateSerializer, UserSerializer, UserUpdateSerializer


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = LoginSerializer


class RefreshView(TokenRefreshView):
    permission_classes = [AllowAny]


class MeView(APIView):
    def get(self, request):
        return ok(UserSerializer(request.user).data)


class UserListView(APIView):
    permission_classes = [IsProcessAdmin]

    def get(self, request):
        queryset = User.objects.filter(is_active=True).prefetch_related("assigned_process_types")
        q = (request.query_params.get("q") or "").strip()
        role = (request.query_params.get("role") or "").strip().upper()
        ordering = (request.query_params.get("ordering") or "email").strip()

        if request.user.role == "PROCESS_ADMIN":
            queryset = queryset.filter(assigned_process_owner=request.user.assigned_process_owner)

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
            data["assigned_process_owner"] = request.user.assigned_process_owner_id
            if data.get("role") not in ["EDITOR", "VIEWER"]:
                data["role"] = "EDITOR"

        serializer = UserCreateSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        invite_link = _build_invite_link(user.email)
        invite_sent = NotificationServiceInstance._send_templated_email(  # noqa: SLF001
            recipient=user.email,
            template_type="USER_INVITE",
            context={
                "invite_link": invite_link,
                "invitee_email": user.email,
                "invited_by": request.user.email,
            },
        )
        return ok(
            {
                "user": UserSerializer(user).data,
                "invite_sent": invite_sent,
                "invite_link": invite_link,
            },
            status=201,
        )


class UserDetailView(APIView):
    permission_classes = [IsProcessAdmin]

    def patch(self, request, pk: int):
        user = get_object_or_404(User, pk=pk, is_active=True)
        if request.user.role == "PROCESS_ADMIN" and user.assigned_process_owner != request.user.assigned_process_owner:
            raise PermissionDenied("You can only manage users in your own process group.")

        data = request.data.copy()
        if request.user.role == "PROCESS_ADMIN":
            data.pop("assigned_process_owner", None)
            if data.get("role") and data.get("role") not in ["EDITOR", "VIEWER"]:
                data["role"] = "EDITOR"

        serializer = UserUpdateSerializer(user, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return ok(UserSerializer(user).data)

    def delete(self, request, pk: int):
        user = get_object_or_404(User, pk=pk, is_active=True)
        if user.id == request.user.id:
            raise ValidationError({"detail": "You cannot delete your own account."})

        if request.user.role == "PROCESS_ADMIN" and user.assigned_process_owner != request.user.assigned_process_owner:
            raise PermissionDenied("You can only delete users in your own process group.")

        user.is_active = False
        user.save(update_fields=["is_active", "updated_at"])
        return ok({"deleted": True})


class WindowsLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not getattr(settings, "WINDOWS_AUTH_ENABLED", False):
            raise PermissionDenied("Windows authentication is not enabled.")

        client_ip = _extract_client_ip(request)
        if not _is_ip_allowed(client_ip):
            raise PermissionDenied("Access denied: you must be connected to the organization network.")

        identity = _extract_windows_identity(request, client_ip)
        if not identity:
            raise ValidationError({"detail": "Windows identity header is missing."})

        email = _identity_to_email(identity)
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if not user:
            raise PermissionDenied("User is not provisioned. Contact an administrator.")

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            }
        )


def _extract_client_ip(request) -> str:
    use_forwarded_for = getattr(settings, "WINDOWS_AUTH_USE_X_FORWARDED_FOR", False)
    if use_forwarded_for:
        forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR", "")
        if forwarded_for:
            parts = [part.strip() for part in forwarded_for.split(",") if part.strip()]
            if parts:
                return parts[0]
    return request.META.get("REMOTE_ADDR", "")


def _is_ip_allowed(client_ip: str) -> bool:
    if not client_ip:
        return False
    allowed_cidrs = getattr(settings, "WINDOWS_AUTH_ALLOWED_CIDRS", [])
    if isinstance(allowed_cidrs, str):
        allowed_cidrs = [part.strip() for part in allowed_cidrs.split(",") if part.strip()]
    try:
        ip_obj = ip_address(client_ip)
    except ValueError:
        return False
    for cidr in allowed_cidrs:
        try:
            if ip_obj in ip_network(cidr, strict=False):
                return True
        except ValueError:
            continue
    return False


def _is_trusted_proxy(client_ip: str) -> bool:
    if not client_ip:
        return False
    trusted_ips = getattr(settings, "WINDOWS_AUTH_TRUSTED_PROXY_IPS", [])
    if isinstance(trusted_ips, str):
        trusted_ips = [part.strip() for part in trusted_ips.split(",") if part.strip()]
    return client_ip in trusted_ips


def _extract_windows_identity(request, client_ip: str) -> str:
    # Preferred path when REMOTE_USER is set by IIS authentication.
    remote_user = (request.META.get("REMOTE_USER") or request.META.get("HTTP_REMOTE_USER") or "").strip()
    if remote_user:
        return remote_user

    # Reverse proxy path: trust forwarded identity only from explicit proxy IPs.
    if _is_trusted_proxy(client_ip):
        forwarded_user = (request.headers.get("X-Windows-User") or "").strip()
        if forwarded_user:
            return forwarded_user

    return ""


def _identity_to_email(identity: str) -> str:
    raw = identity.strip()
    if "\\" in raw:
        raw = raw.split("\\", 1)[1]
    if "@" in raw:
        return raw.lower()
    domain = (getattr(settings, "WINDOWS_AUTH_EMAIL_DOMAIN", "") or "").strip()
    if domain:
        return f"{raw.lower()}@{domain.lower()}"
    return raw.lower()


def _build_invite_link(email: str) -> str:
    base_url = (getattr(settings, "APP_WINDOWS_LOGIN_URL", "") or "").strip() or "http://localhost:5173/login?mode=windows"
    token = signing.dumps({"email": email}, salt="windows-invite")
    split = urlsplit(base_url)
    query = dict(parse_qsl(split.query, keep_blank_values=True))
    query["invite"] = token
    new_query = urlencode(query, doseq=True)
    return urlunsplit((split.scheme, split.netloc, split.path, new_query, split.fragment))
