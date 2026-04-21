from rest_framework.response import Response


def ok(data, status=200):
    return Response({"ok": True, "data": data}, status=status)


def fail(code, message, details=None, status=400):
    return Response(
        {
            "ok": False,
            "error": {
                "code": code,
                "message": message,
                "details": details or {},
            },
        },
        status=status,
    )
