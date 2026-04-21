import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")


def _get_int_env(name: str, default: int) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default

SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-budget-process-calendar-secret-key")
DEBUG = os.getenv("DEBUG", "True").lower() == "true"
ALLOWED_HOSTS = [host.strip() for host in os.getenv("ALLOWED_HOSTS", "*").split(",") if host.strip()]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "django_filters",
    "drf_spectacular",
    "apps.accounts",
    "apps.calendar_master",
    "apps.events",
    "apps.notifications",
    "apps.analytics",
    "apps.templates",
    "apps.governance",
    "apps.reports",
    "apps.integrations",
    "apps.audits",
    "apps.common",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "apps.common.middleware.RequestTimingMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("DATABASE_NAME", "budget_calendar"),
        "USER": os.getenv("DATABASE_USER", "postgres"),
        "PASSWORD": os.getenv("DATABASE_PASSWORD", "postgres"),
        "HOST": os.getenv("DATABASE_HOST", "localhost"),
        "PORT": os.getenv("DATABASE_PORT", "5432"),
    }
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Africa/Johannesburg"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_USER_MODEL = "accounts.User"
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_PAGINATION_CLASS": "apps.common.pagination.StandardPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": False,
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Budget Process Calendar API",
    "DESCRIPTION": "Sprint 1 API for Budget Process Calendar",
    "VERSION": "1.0.0",
}

EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend")

SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
SMTP_PORT = os.getenv("SMTP_PORT", "").strip()
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASS = os.getenv("SMTP_PASS", "").strip()
SMTP_SECURE = os.getenv("SMTP_SECURE", "").strip().lower() == "true"

EMAIL_HOST = SMTP_HOST or os.getenv("EMAIL_HOST", "localhost")
EMAIL_PORT = int(SMTP_PORT or os.getenv("EMAIL_PORT", "25"))
EMAIL_HOST_USER = SMTP_USER or os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = SMTP_PASS or os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "false").lower() == "true"
EMAIL_USE_SSL = SMTP_SECURE or os.getenv("EMAIL_USE_SSL", "false").lower() == "true"
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", EMAIL_HOST_USER or "no-reply@budget-calendar.local")
EMAIL_NOTIFICATIONS_ENABLED = os.getenv("EMAIL_NOTIFICATIONS_ENABLED", "true").lower() == "true"
EMAIL_FORCE_RECIPIENT = os.getenv("EMAIL_FORCE_RECIPIENT", "").strip()
APP_DASHBOARD_URL = os.getenv("APP_DASHBOARD_URL", "http://localhost:5173/dashboard").strip()
APP_APPROVALS_URL = os.getenv("APP_APPROVALS_URL", "http://localhost:5173/approvals").strip()
APP_INTEGRATIONS_URL = os.getenv("APP_INTEGRATIONS_URL", "http://localhost:5173/settings/integrations").strip()
APP_WINDOWS_LOGIN_URL = os.getenv("APP_WINDOWS_LOGIN_URL", "http://localhost:5173/login?mode=windows").strip()
STANDARD_DIGEST_MORNING_HOUR = _get_int_env("STANDARD_DIGEST_MORNING_HOUR", 9)
STANDARD_DIGEST_AFTERNOON_HOUR = _get_int_env("STANDARD_DIGEST_AFTERNOON_HOUR", 14)

WINDOWS_AUTH_ENABLED = os.getenv("WINDOWS_AUTH_ENABLED", "false").lower() == "true"
WINDOWS_AUTH_EMAIL_DOMAIN = os.getenv("WINDOWS_AUTH_EMAIL_DOMAIN", "").strip()
WINDOWS_AUTH_USE_X_FORWARDED_FOR = os.getenv("WINDOWS_AUTH_USE_X_FORWARDED_FOR", "false").lower() == "true"
WINDOWS_AUTH_TRUSTED_PROXY_IPS = [
    ip.strip()
    for ip in os.getenv("WINDOWS_AUTH_TRUSTED_PROXY_IPS", "127.0.0.1,::1").split(",")
    if ip.strip()
]
WINDOWS_AUTH_ALLOWED_CIDRS = [
    cidr.strip()
    for cidr in os.getenv("WINDOWS_AUTH_ALLOWED_CIDRS", "10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,127.0.0.1/32").split(",")
    if cidr.strip()
]

LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
DJANGO_SQL_LOG = os.getenv("DJANGO_SQL_LOG", "false").lower() == "true"
LOG_TO_FILE = os.getenv("LOG_TO_FILE", "false").lower() == "true"
LOG_FILE_PATH = os.getenv("LOG_FILE_PATH", str(BASE_DIR / "logs" / "backend.log")).strip()
LOG_FILE_MAX_BYTES = _get_int_env("LOG_FILE_MAX_BYTES", 10 * 1024 * 1024)
LOG_FILE_BACKUP_COUNT = _get_int_env("LOG_FILE_BACKUP_COUNT", 5)

if LOG_TO_FILE:
    Path(LOG_FILE_PATH).parent.mkdir(parents=True, exist_ok=True)

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "standard": {
            "format": "%(asctime)s | %(levelname)s | %(name)s | %(message)s",
            "datefmt": "%Y-%m-%d %H:%M:%S",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "standard",
        },
    },
    "root": {
        "handlers": ["console"],
        "level": LOG_LEVEL,
    },
    "loggers": {
        "django": {
            "handlers": ["console"],
            "level": LOG_LEVEL,
            "propagate": False,
        },
        "apps": {
            "handlers": ["console"],
            "level": LOG_LEVEL,
            "propagate": False,
        },
        "django.db.backends": {
            "handlers": ["console"],
            "level": "DEBUG" if DJANGO_SQL_LOG else "WARNING",
            "propagate": False,
        },
    },
}

if LOG_TO_FILE:
    LOGGING["handlers"]["file"] = {
        "class": "logging.handlers.RotatingFileHandler",
        "filename": LOG_FILE_PATH,
        "maxBytes": LOG_FILE_MAX_BYTES,
        "backupCount": LOG_FILE_BACKUP_COUNT,
        "formatter": "standard",
        "encoding": "utf-8",
    }
    LOGGING["root"]["handlers"].append("file")
    LOGGING["loggers"]["django"]["handlers"].append("file")
    LOGGING["loggers"]["apps"]["handlers"].append("file")
    LOGGING["loggers"]["django.db.backends"]["handlers"].append("file")
