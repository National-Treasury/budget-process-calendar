import logging
import time


logger = logging.getLogger(__name__)


class RequestTimingMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start = time.time()
        response = self.get_response(request)
        duration = round((time.time() - start) * 1000, 2)
        logger.info(
            "method=%s path=%s status=%s duration_ms=%s user=%s",
            request.method,
            request.path,
            response.status_code,
            duration,
            getattr(request.user, "id", None),
        )
        return response
