from django.db import connection
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny

from apps.common.api_response import fail, ok


@api_view(["GET"])
@permission_classes([AllowAny])
def health_view(request):
    return ok({"status": "ok"})


@api_view(["GET"])
@permission_classes([AllowAny])
def ready_view(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return ok({"status": "ready"})
    except Exception as exc:  # pragma: no cover
        return fail("NOT_READY", "Database unavailable", {"error": str(exc)}, status=503)
