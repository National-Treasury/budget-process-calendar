from django.contrib import admin

from .models import FinancialYear, Holiday, ProcessOwner, ProcessType


admin.site.register(FinancialYear)
admin.site.register(ProcessType)
admin.site.register(Holiday)


@admin.register(ProcessOwner)
class ProcessOwnerAdmin(admin.ModelAdmin):
    list_display = ("name", "cd", "division", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name", "cd", "division")
    fields = ("name", "cd", "division", "process_types", "is_active")
    filter_horizontal = ("process_types",)
