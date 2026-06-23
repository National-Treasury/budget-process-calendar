from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    model = User
    ordering = ("email",)
    list_display = ("email", "first_name", "last_name", "role", "show_external_contact", "show_technical_contact", "is_active", "is_staff")
    list_filter = ("role", "show_external_contact", "show_technical_contact", "is_active", "is_staff", "is_superuser")
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Personal info", {"fields": ("first_name", "last_name", "show_external_contact", "show_technical_contact")}),
        (
            "Permissions",
            {
                "fields": (
                    "role",
                    "assigned_process_types",
                    "is_active",
                    "is_staff",
                    "is_superuser",
                )
            },
        ),
        ("Important dates", {"fields": ("last_login",)}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": (
                    "email",
                    "password1",
                    "password2",
                    "role",
                    "show_external_contact",
                    "show_technical_contact",
                    "is_active",
                    "is_staff",
                ),
            },
        ),
    )
    search_fields = ("email", "first_name", "last_name")
    filter_horizontal = ("assigned_process_types",)
