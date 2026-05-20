from __future__ import annotations

import json
import os
from datetime import timedelta
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from django.utils import timezone


class MicrosoftOAuthError(ValueError):
    pass


class MicrosoftOAuthService:
    DEFAULT_TOKEN_URL = "https://login.microsoftonline.com/common/oauth2/v2.0/token"
    DEFAULT_SCOPE = "offline_access User.Read Calendars.ReadWrite"
    MOCK_TOKEN_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 30

    @staticmethod
    def _http_post_form(url: str, form_data: dict[str, str]) -> dict:
        body = urlencode(form_data).encode("utf-8")
        request = Request(
            url=url,
            data=body,
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "User-Agent": "budget-calendar-integrations/1.0",
            },
            method="POST",
        )
        with urlopen(request, timeout=10) as response:
            payload = response.read().decode("utf-8", errors="replace")
            return json.loads(payload)

    @classmethod
    def _mock_token_payload(cls, authorization_code: str) -> dict:
        code = (authorization_code or "local-dev").replace(" ", "_")[:24]
        return {
            "access_token": f"mock_access_{code}_{int(timezone.now().timestamp())}",
            "refresh_token": f"mock_refresh_{code}_{int(timezone.now().timestamp())}",
            "expires_in": cls.MOCK_TOKEN_EXPIRES_IN_SECONDS,
            "account_email": f"{code}@outlook.local",
        }

    @classmethod
    def exchange_authorization_code(cls, *, authorization_code: str, redirect_uri: str | None = None) -> dict:
        client_id = os.getenv("MICROSOFT_CLIENT_ID", "").strip()
        client_secret = os.getenv("MICROSOFT_CLIENT_SECRET", "").strip()
        token_url = os.getenv("MICROSOFT_TOKEN_URL", cls.DEFAULT_TOKEN_URL).strip() or cls.DEFAULT_TOKEN_URL

        if not client_id or not client_secret:
            return cls._mock_token_payload(authorization_code)

        form_data = {
            "client_id": client_id,
            "client_secret": client_secret,
            "grant_type": "authorization_code",
            "code": authorization_code or "local-dev",
            "scope": os.getenv("MICROSOFT_SCOPE", cls.DEFAULT_SCOPE),
        }
        if redirect_uri:
            form_data["redirect_uri"] = redirect_uri

        try:
            payload = cls._http_post_form(token_url, form_data)
        except HTTPError as error:
            raise MicrosoftOAuthError(f"Microsoft token endpoint returned HTTP {error.code}.") from error
        except URLError as error:
            raise MicrosoftOAuthError(f"Microsoft token endpoint URL error: {error.reason}") from error
        except Exception as error:  # noqa: BLE001
            raise MicrosoftOAuthError(str(error)) from error

        if "access_token" not in payload:
            raise MicrosoftOAuthError("Microsoft token exchange failed: missing access token in response.")
        return {
            "access_token": payload["access_token"],
            "refresh_token": payload.get("refresh_token", ""),
            "expires_in": int(payload.get("expires_in", 3600)),
            "account_email": payload.get("account_email", ""),
        }

    @classmethod
    def refresh_access_token(cls, *, refresh_token: str) -> dict:
        client_id = os.getenv("MICROSOFT_CLIENT_ID", "").strip()
        client_secret = os.getenv("MICROSOFT_CLIENT_SECRET", "").strip()
        token_url = os.getenv("MICROSOFT_TOKEN_URL", cls.DEFAULT_TOKEN_URL).strip() or cls.DEFAULT_TOKEN_URL

        if not client_id or not client_secret:
            now_stamp = int(timezone.now().timestamp())
            return {
                "access_token": f"mock_access_refreshed_{now_stamp}",
                "refresh_token": refresh_token,
                "expires_in": cls.MOCK_TOKEN_EXPIRES_IN_SECONDS,
            }

        form_data = {
            "client_id": client_id,
            "client_secret": client_secret,
            "grant_type": "refresh_token",
            "refresh_token": refresh_token,
            "scope": os.getenv("MICROSOFT_SCOPE", cls.DEFAULT_SCOPE),
        }
        try:
            payload = cls._http_post_form(token_url, form_data)
        except HTTPError as error:
            raise MicrosoftOAuthError(f"Microsoft token refresh returned HTTP {error.code}.") from error
        except URLError as error:
            raise MicrosoftOAuthError(f"Microsoft token refresh URL error: {error.reason}") from error
        except Exception as error:  # noqa: BLE001
            raise MicrosoftOAuthError(str(error)) from error

        if "access_token" not in payload:
            raise MicrosoftOAuthError("Microsoft token refresh failed: missing access token in response.")
        return {
            "access_token": payload["access_token"],
            "refresh_token": payload.get("refresh_token", refresh_token),
            "expires_in": int(payload.get("expires_in", 3600)),
        }

    @staticmethod
    def token_expiry(expires_in_seconds: int):
        return timezone.now() + timedelta(seconds=max(int(expires_in_seconds), 60))


MicrosoftOAuthServiceInstance = MicrosoftOAuthService()
